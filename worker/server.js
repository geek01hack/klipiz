// Klipiz — worker de téléchargement YouTube (yt-dlp + FFmpeg).
// Petit serveur Node sans dépendance externe : il doit tourner SÉPARÉMENT
// de l'app Next.js (Vercel ne peut pas faire tourner yt-dlp + FFmpeg de
// façon fiable : pas de binaire, limite de temps, pas de stockage).
// Déploiement : Railway ou Render, voir README.md dans ce dossier.
//
// Sécurité :
// - L'ID vidéo est validé (11 caractères, [A-Za-z0-9_-]) avant tout usage.
// - yt-dlp est lancé avec execFile (tableau d'arguments, JAMAIS de shell),
//   donc aucune entrée ne peut injecter une commande.
// - Pas de playlists, durée max 2 h, taille max 500 Mo.
// - Secret partagé optionnel (YTDLP_SHARED_SECRET) : si défini, l'appelant
//   doit envoyer l'en-tête X-Klipiz-Worker-Key.
// - Cookies YouTube optionnels (YTDLP_COOKIES_B64 / YTDLP_COOKIES_FILE) :
//   ils ne sont jamais journalisés ni renvoyés ; le fichier temporaire
//   décodé est en mode 0600. Voir README.md, section « Cookies YouTube ».
// - Les journaux ne contiennent ni mot de passe ni clé (seulement
//   l'ID vidéo, la taille et la durée).
"use strict";

const http = require("http");
const { execFile, spawn } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");

const PORT = Number(process.env.PORT || 3001);
const MAX_DURATION_SECONDS = 2 * 60 * 60; // 2 h
const MAX_BYTES = 500 * 1024 * 1024; // 500 Mo
const DOWNLOAD_TIMEOUT_MS = 5 * 60 * 1000; // 5 min max par téléchargement
const MAX_CONCURRENT = 2; // pour ne pas saturer un petit serveur à 5 $/mois
const SHARED_SECRET = process.env.YTDLP_SHARED_SECRET || "";
const YTDLP_BIN = process.env.YTDLP_BIN || "yt-dlp";

// CORRIGÉ (1er déc.) : YouTube bloque parfois le téléchargement sur
// l'IP du serveur (« Sign in to confirm you're not a bot ») — ça a
// marché le matin (Rick Astley, 20,1 Mo), puis bloqué l'après-midi.
// Support OPTIONNEL des cookies YouTube, sans jamais les commiter :
// - YTDLP_COOKIES_B64 : contenu base64 d'un fichier cookies.txt
//   (format Netscape, exporté depuis un navigateur). Le worker le
//   décode au démarrage dans un fichier temporaire (mode 0600).
// - YTDLP_COOKIES_FILE : chemin d'un fichier cookies.txt déjà monté
//   sur le serveur (Render : Secret File, par exemple).
// Sans cookies, le comportement ne change pas (message clair anti-robot).
// Aucun cookie n'est jamais écrit dans les journaux ni renvoyé au client.
const COOKIES_B64 = process.env.YTDLP_COOKIES_B64 || "";
const COOKIES_FILE = process.env.YTDLP_COOKIES_FILE || "";
let cookiesPath = "";
let cookiesConfigured = false;

function setupCookies() {
  if (COOKIES_FILE) {
    if (fs.existsSync(COOKIES_FILE)) {
      cookiesPath = COOKIES_FILE;
      cookiesConfigured = true;
      log("cookies YouTube : configurés (fichier YTDLP_COOKIES_FILE)");
    } else {
      log("cookies YouTube : YTDLP_COOKIES_FILE introuvable, ignoré :", COOKIES_FILE);
    }
    return;
  }
  if (COOKIES_B64) {
    try {
      const decoded = Buffer.from(COOKIES_B64, "base64").toString("utf8");
      // Un fichier cookies.txt Netscape contient des lignes séparées par
      // des tabulations (ou l'en-tête « # Netscape HTTP Cookie File »).
      if (!decoded.includes("\t") && !decoded.includes("# Netscape HTTP Cookie File")) {
        throw new Error("contenu non reconnu (pas un fichier cookies.txt Netscape)");
      }
      const tmp = path.join(os.tmpdir(), `klipiz-cookies-${crypto.randomBytes(8).toString("hex")}.txt`);
      fs.writeFileSync(tmp, decoded, { mode: 0o600 });
      cookiesPath = tmp;
      cookiesConfigured = true;
      log("cookies YouTube : configurés (via YTDLP_COOKIES_B64)");
    } catch (e) {
      log("cookies YouTube : YTDLP_COOKIES_B64 invalide, ignoré :", e.message);
    }
    return;
  }
  log("cookies YouTube : non configurés (téléchargement sans cookies)");
}
setupCookies();

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

let activeDownloads = 0;
let ytDlpVersion = null;
let ffmpegAvailable = false;

function log(...args) {
  console.log(new Date().toISOString(), ...args);
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > 4096) {
        reject(new Error("Corps trop gros."));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch {
        reject(new Error("JSON invalide."));
      }
    });
    req.on("error", reject);
  });
}

function checkSecret(req) {
  if (!SHARED_SECRET) return true;
  const key = req.headers["x-klipiz-worker-key"];
  return typeof key === "string" && key.length > 0 && key === SHARED_SECRET;
}

/** Télécharge la vidéo en mp4 (720p max) dans un fichier temporaire.
 * En cas de blocage anti-robot, on réessaie UNE fois avec le client
 * lecteur « android » de YouTube (parfois moins bloqué que le client web
 * par défaut sur une IP de serveur). Vérifié le 2 déc. 2026 depuis une
 * IP de centre de données : les clients web, android, ios et tv sont
 * TOUS bloqués sans cookies — le réessai n'est donc pas une garantie,
 * juste une deuxième chance quand l'IP n'est que partiellement marquée.
 * Sans cookies, le téléchargement reste fragile : le vrai repli est
 * l'import du fichier depuis YouTube Studio (voir le message d'erreur). */
function downloadVideo(videoId, attempt = 0) {
  return new Promise((resolve, reject) => {
    const tmpFile = path.join(
      os.tmpdir(),
      `klipiz-${videoId}-${crypto.randomBytes(8).toString("hex")}.mp4`,
    );
    const url = `https://www.youtube.com/watch?v=${videoId}`;
    const args = [
      "--no-playlist",
      "--no-warnings",
      "--no-progress",
      // Cookies YouTube optionnels (voir setupCookies) : quand ils sont
      // configurés, yt-dlp les envoie et YouTube bloque moins souvent.
      ...(cookiesConfigured ? ["--cookies", cookiesPath] : []),
      // 2e tentative (attempt 1) : client lecteur android.
      ...(attempt === 1 ? ["--extractor-args", "youtube:player_client=android"] : []),
      // Reprises en cas d'erreur réseau passagère (pas du blocage anti-robot).
      "--retries",
      "2",
      "--fragment-retries",
      "2",
      "--socket-timeout",
      "30",
      "--match-filter",
      `duration < ${MAX_DURATION_SECONDS}`,
      "--max-filesize",
      "500M",
      "-f",
      "bv*[height<=720][ext=mp4]+ba[ext=m4a]/b[height<=720][ext=mp4]/b[height<=720]",
      "--merge-output-format",
      "mp4",
      "-o",
      tmpFile,
      url,
    ];
    // execFile sans shell : les arguments sont passés tels quels, aucune
    // injection de commande possible même avec une entrée hostile.
    // Les motifs d'erreur sont testés sur stderr UNIQUEMENT : err.message
    // contient la ligne de commande (donc « --max-filesize »), ce qui
    // fausserait la détection.
    let stderrText = "";
    const child = execFile(YTDLP_BIN, args, { timeout: DOWNLOAD_TIMEOUT_MS }, (err) => {
      if (err) {
        fs.unlink(tmpFile, () => undefined);
        if (err.killed) {
          return reject(new Error("Téléchargement trop long (plus de 5 minutes) : vidéo trop lourde ou connexion trop lente."));
        }
        if (/Sign in to confirm|not a bot|cookies-from-browser/i.test(stderrText)) {
          if (attempt === 0) {
            // 2e chance : on réessaie une fois avec le client android.
            log("[yt-dlp]", videoId, "anti-robot sur le client web, nouvel essai avec le client android");
            fs.unlink(tmpFile, () => undefined);
            return downloadVideo(videoId, 1).then(resolve, reject);
          }
          if (cookiesConfigured) {
            return reject(new Error("YouTube demande une vérification anti-robot même avec les cookies configurés sur ce serveur : cette vidéo ne peut pas être téléchargée ici. Essaie ta propre vidéo importée depuis YouTube Studio."));
          }
          return reject(new Error("YouTube demande une vérification anti-robot sur ce serveur : cette vidéo ne peut pas être téléchargée sans cookies. Essaie ta propre vidéo importée depuis YouTube Studio."));
        }
        if (/File is larger|exceeds the limit/i.test(stderrText)) {
          return reject(new Error("Vidéo trop lourde (limite : 500 Mo)."));
        }
        if (/match-filter|longer than/i.test(stderrText)) {
          return reject(new Error("Vidéo trop longue (limite : 2 heures)."));
        }
        if (/Private video|Video unavailable|This video is unavailable/i.test(stderrText)) {
          return reject(new Error("Vidéo introuvable, privée ou non disponible."));
        }
        return reject(new Error("Vidéo introuvable, privée ou non téléchargeable. Vérifie l'URL et les droits de la vidéo."));
      }
      fs.stat(tmpFile, (statErr, stat) => {
        if (statErr || !stat) {
          fs.unlink(tmpFile, () => undefined);
          return reject(new Error("Téléchargement terminé mais fichier introuvable côté serveur."));
        }
        if (stat.size > MAX_BYTES) {
          fs.unlink(tmpFile, () => undefined);
          return reject(new Error("Vidéo trop lourde (limite : 500 Mo)."));
        }
        if (stat.size === 0) {
          fs.unlink(tmpFile, () => undefined);
          return reject(new Error("Téléchargement vide : la vidéo n'a pas pu être récupérée."));
        }
        resolve({ tmpFile, size: stat.size });
      });
    });
    // Le message d'erreur de yt-dlp arrive sur stderr : on le garde pour
    // le journal (sans mot de passe) et pour classer l'erreur ci-dessus.
    if (child.stderr) {
      child.stderr.on("data", (d) => {
        stderrText += d.toString();
      });
      child.on("close", () => {
        if (stderrText.trim()) log("[yt-dlp]", videoId, stderrText.trim().slice(0, 500));
      });
    }
  });
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/health") {
      return sendJson(res, 200, {
        ok: true,
        service: "klipiz-ytdlp-worker",
        ytDlp: ytDlpVersion,
        ffmpeg: ffmpegAvailable,
        activeDownloads,
        // Booléen seulement : aucun contenu de cookie n'est exposé.
        cookiesConfigured,
      });
    }

    if (req.method === "POST" && req.url === "/download") {
      if (!checkSecret(req)) {
        return sendJson(res, 401, { error: "Clé du worker invalide." });
      }
      if (activeDownloads >= MAX_CONCURRENT) {
        return sendJson(res, 429, { error: "Trop de téléchargements en cours, réessaie dans un moment." });
      }
      let body;
      try {
        body = await readJsonBody(req);
      } catch (e) {
        return sendJson(res, 400, { error: e.message || "Requête invalide." });
      }
      const videoId = String(body.videoId || "").trim();
      if (!VIDEO_ID_RE.test(videoId)) {
        return sendJson(res, 400, { error: "ID vidéo YouTube invalide (11 caractères attendus)." });
      }
      if (!ytDlpVersion) {
        return sendJson(res, 503, { error: "yt-dlp n'est pas installé sur ce worker." });
      }
      activeDownloads += 1;
      log("[download] début", videoId);
      let result;
      try {
        result = await downloadVideo(videoId);
      } catch (e) {
        activeDownloads -= 1;
        log("[download] échec", videoId, e.message);
        return sendJson(res, 422, { error: e.message || "Téléchargement impossible." });
      }
      activeDownloads -= 1;
      log("[download] ok", videoId, `${(result.size / 1024 / 1024).toFixed(1)} Mo`);
      res.writeHead(200, {
        "Content-Type": "video/mp4",
        "Content-Length": result.size,
        "Content-Disposition": `attachment; filename="klipiz-${videoId}.mp4"`,
      });
      const stream = fs.createReadStream(result.tmpFile);
      stream.on("error", () => {
        fs.unlink(result.tmpFile, () => undefined);
        res.end();
      });
      stream.on("end", () => fs.unlink(result.tmpFile, () => undefined));
      stream.pipe(res);
      return;
    }

    return sendJson(res, 404, { error: "Route inconnue. Utilise GET /health ou POST /download." });
  } catch (e) {
    console.error(e);
    if (!res.headersSent) sendJson(res, 500, { error: "Erreur interne du worker." });
  }
});

// Vérification des binaires au démarrage (journal seulement).
execFile(YTDLP_BIN, ["--version"], (err, stdout) => {
  ytDlpVersion = err ? null : String(stdout || "").trim();
  log("yt-dlp:", ytDlpVersion || "INTROUVABLE");
});
spawn("ffmpeg", ["-version"])
  .on("error", () => {
    ffmpegAvailable = false;
    log("ffmpeg: INTROUVABLE (la fusion vidéo+audio échouera)");
  })
  .on("close", (code) => {
    ffmpegAvailable = code === 0;
    log("ffmpeg:", ffmpegAvailable ? "ok" : "INTROUVABLE");
  });

server.listen(PORT, () => {
  log(`Klipiz yt-dlp worker en écoute sur le port ${PORT} (max ${MAX_CONCURRENT} téléchargements en parallèle, 720p, 2 h, 500 Mo)`);
});

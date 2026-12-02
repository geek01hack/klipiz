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
let cookiesCount = 0; // nombre de lignes de cookies (pas de valeurs) : sert à vérifier que le fichier est arrivé complet sur le serveur.

// CORRIGÉ (2 déc. 2026, 12:22) : le fichier cookies.txt filtré pour ne
// garder que youtube.com avait perdu sa ligne d'en-tête
// « # Netscape HTTP Cookie File » — yt-dlp refuse alors le fichier :
// « '...' does not look like a Netscape format cookies file » (reproduit
// en local avec yt-dlp 2026.11.23 : sans en-tête = erreur, avec = accepté).
// Le worker normalise donc le contenu avant de l'écrire : il ajoute
// l'en-tête quand elle manque et ignore les lignes vides ou invalides
// (moins de 7 champs séparés par des tabulations, format Netscape).
// Les valeurs des cookies ne sont jamais journalisées.
function normalizeCookiesText(text) {
  const lines = String(text || "")
    .replace(/^\uFEFF/, "")
    .split("\n")
    .map((l) => l.replace(/\r$/, "").trimEnd())
    .filter((l) => {
      if (l.trim() === "") return false;
      if (l.trim().startsWith("#")) return true;
      return l.split("\t").length >= 7;
    });
  const hasHeader = lines.some((l) => l.trim() === "# Netscape HTTP Cookie File");
  if (!hasHeader) lines.unshift("# Netscape HTTP Cookie File");
  return lines.join("\n") + "\n";
}

function setupCookies() {
  if (COOKIES_FILE) {
    if (fs.existsSync(COOKIES_FILE)) {
      try {
        const normalized = normalizeCookiesText(fs.readFileSync(COOKIES_FILE, "utf8"));
        if (countCookieLines(normalized) === 0) {
          throw new Error("aucune ligne de cookie valide");
        }
        const tmp = path.join(os.tmpdir(), `klipiz-cookies-${crypto.randomBytes(8).toString("hex")}.txt`);
        fs.writeFileSync(tmp, normalized, { mode: 0o600 });
        cookiesPath = tmp;
        cookiesConfigured = true;
        cookiesCount = countCookieLines(normalized);
        log(`cookies YouTube : configurés (fichier YTDLP_COOKIES_FILE, ${cookiesCount} lignes)`);
      } catch (e) {
        log("cookies YouTube : YTDLP_COOKIES_FILE invalide, ignoré :", e.message);
      }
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
      const normalized = normalizeCookiesText(decoded);
      if (countCookieLines(normalized) === 0) {
        throw new Error("aucune ligne de cookie valide");
      }
      const tmp = path.join(os.tmpdir(), `klipiz-cookies-${crypto.randomBytes(8).toString("hex")}.txt`);
      fs.writeFileSync(tmp, normalized, { mode: 0o600 });
      cookiesPath = tmp;
      cookiesConfigured = true;
      cookiesCount = countCookieLines(normalized);
      log(`cookies YouTube : configurés (via YTDLP_COOKIES_B64, ${cookiesCount} lignes)`);
    } catch (e) {
      log("cookies YouTube : YTDLP_COOKIES_B64 invalide, ignoré :", e.message);
    }
    return;
  }
  log("cookies YouTube : non configurés (téléchargement sans cookies)");
}

// Compte les lignes de cookies utiles (sans les commentaires ni les
// lignes vides) — jamais les valeurs, seulement un nombre.
function countCookieLines(text) {
  return String(text || "")
    .split("\n")
    .filter((l) => l.trim() !== "" && !l.trim().startsWith("#"))
    .length;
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

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Stratégie multi-clients, façon savefrom.net : YouTube sert la vidéo
// différemment selon le « player client » demandé (web, application
// Android, iOS, TV…). Deux problèmes distincts, trouvés sur GitHub
// (yt-dlp-rescue, Brainicism/bgutil-ytdlp-pot-provider) et vérifiés
// en local le 2 déc. 2026 :
// 1) SABR (depuis 2024) : le client web ne sert plus que du 360p.
//    Les clients TV / web intégré contournent SABR et exposent la
//    liste complète des formats (240p à 2160p, vidéo et audio séparés).
// 2) Anti-robot : sur une IP de serveur, le client web est presque
//    toujours bloqué ; un autre client passe parfois.
// On essaie donc des COMBINAISONS de clients (yt-dlp fusionne les
// listes de formats des clients d'une même tentative) et on garde le
// premier succès. La première tentative (tv,web_embedded) expose le
// 720p séparé (format 136, mp4) + audio 140, fusionnés par ffmpeg.
// Vérifié le 2 déc. 2026, sans cookies, IP de centre de données :
// Rick Astley téléchargé en 1280×720 + AAC, 21 Mo, en 16 s.
// Sans cookies, le téléchargement reste fragile : le vrai repli est
// l'import du fichier depuis YouTube Studio.
// Les jetons PO (bgutil-ytdlp-pot-provider) n'ont PAS été ajoutés :
// ils demandent un deuxième service Node + build natif canvas, et
// les clients TV suffisent pour l'instant — à réévaluer si YouTube
// bloque aussi les clients TV.
const PLAYER_CLIENTS = [
  { clients: "tv,web_embedded", skip: "webpage" },
  { clients: "android_vr,tv_downgraded", skip: "webpage" },
  { clients: "web,android_vr,tv_downgraded", skip: "webpage" },
  { clients: "android", skip: "" },
  { clients: "ios", skip: "" },
  { clients: "mweb", skip: "" },
  { clients: "web", skip: "" },
];
const ATTEMPT_TIMEOUT_MS = 90 * 1000; // max par tentative (client)
const ATTEMPT_DELAY_MS = 2000; // pause entre deux clients, pour ne pas marteler YouTube

/** Classe une erreur yt-dlp (lue sur stderr) :
 * - « antibot » / « retry » : on peut essayer le client suivant ;
 * - « fatal » : on arrête tout de suite (vidéo trop longue / trop lourde
 *   seulement — ce sont les deux seuls cas vraiment définitifs) ;
 * - « timeout » : tentative trop lente, on peut essayer le client suivant.
 * CORRIGÉ (2 déc. 2026, 12:00) : le téléchargement de Rick Astley a
 * échoué sur Render avec le message « Vidéo introuvable, privée ou non
 * téléchargeable » alors que la vidéo est publique. Cause : plusieurs
 * blocages YouTube réels (« Unable to download API page: HTTP Error
 * 403 », « Unable to download video data: HTTP Error 403 », « nsig
 * extraction failed », « Failed to fetch PO token », « The request was
 * denied ») n'étaient dans AUCUNE liste : ils tombaient dans le cas
 * par défaut « fatal », qui arrêtait tout dès la première tentative
 * (tv,web_embedded) sans essayer les 6 autres clients, et mentait à
 * l'utilisateur. Règle désormais : une erreur inconnue = on réessaie
 * avec le client suivant ; seul « trop long / trop lourd » est fatal.
 * Même « Video unavailable » / « Private video » devient un réessai :
 * certains clients renvoient « Video unavailable » pour une vidéo qui
 * existe (réponse incomplète côté YouTube) alors qu'un autre client
 * passe — si la vidéo est vraiment privée, les 7 clients échouent et
 * le message final le dit honnêtement. */
function classifyYtDlpError(stderrText, killed) {
  if (killed) return { kind: "timeout", message: "Téléchargement trop long (plus de 5 minutes) : vidéo trop lourde ou connexion trop lente." };
  if (/Sign in to confirm|not a bot|cookies-from-browser|Verify you are a human/i.test(stderrText)) {
    return { kind: "antibot" };
  }
  // Blocages YouTube et erreurs réseau / extraction : on essaie le
  // client suivant. Liste élargie le 2 déc. 2026 (voir commentaire
  // ci-dessus) : HTTP 403 sur la page API ou les données vidéo, échec
  // d'extraction nsig, jeton PO manquant, requête refusée.
  if (/The page needs to be reloaded|Requested format is not available|No video formats found|Did not get any formats|extractor error|Unable to extract|Unable to download|Failed to extract|Failed to fetch|HTTP Error 403|HTTP Error 429|Too Many Requests|Connection reset|timed out|Temporary failure|nsig|PO token|po_token|Proof of Origin|The request was denied|Private video|Video unavailable|This video is unavailable|age.?restricted|Sign in to confirm your age/i.test(stderrText)) {
    return { kind: "retry" };
  }
  if (/File is larger|exceeds the limit/i.test(stderrText)) {
    return { kind: "fatal", message: "Vidéo trop lourde (limite : 500 Mo)." };
  }
  if (/match-filter|longer than/i.test(stderrText)) {
    return { kind: "fatal", message: "Vidéo trop longue (limite : 2 heures)." };
  }
  // Erreur inconnue : on réessaie avec le client suivant au lieu
  // d'affirmer que la vidéo est introuvable (voir correctif ci-dessus).
  return { kind: "retry" };
}

/** Une tentative de téléchargement avec UNE combinaison de clients
 * YouTube précis (ex. "tv,web_embedded"). */
function downloadOnce(videoId, attempt, tmpFile, timeoutMs) {
  return new Promise((resolve, reject) => {
    const url = `https://www.youtube.com/watch?v=${videoId}`;
    const args = [
      "--no-playlist",
      "--no-warnings",
      "--no-progress",
      // Cookies YouTube optionnels (voir setupCookies) : quand ils sont
      // configurés, yt-dlp les envoie et YouTube bloque moins souvent.
      ...(cookiesConfigured ? ["--cookies", cookiesPath] : []),
      "--extractor-args",
      `youtube:player_client=${attempt.clients}`,
      // player_skip=webpage : contourne SABR (le web ne sert que 360p)
      // en demandant les formats aux clients TV / web intégré.
      ...(attempt.skip ? ["--extractor-args", `youtube:player_skip=${attempt.skip}`] : []),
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
    const child = execFile(YTDLP_BIN, args, { timeout: timeoutMs }, (err) => {
      if (err) {
        fs.unlink(tmpFile, () => undefined);
        const classified = classifyYtDlpError(stderrText, Boolean(err.killed));
        const error = new Error(classified.message || "Blocage anti-robot YouTube.");
        error.kind = classified.kind;
        // Extrait brut de l'erreur yt-dlp (première ligne utile, 200
        // caractères max) : il est joint au message final quand tous les
        // clients échouent, pour ne plus jamais afficher « vidéo
        // introuvable » sans dire la vraie cause. Il ne contient ni
        // cookie ni secret (seulement l'ID vidéo et le texte d'erreur).
        const firstLine = stderrText
          .split("\n")
          .map((l) => l.replace(/^ERROR:\s*/, "").trim())
          .find((l) => l.length > 0);
        error.detail = firstLine ? firstLine.slice(0, 200) : "";
        return reject(error);
      }
      fs.stat(tmpFile, (statErr, stat) => {
        if (statErr || !stat) {
          fs.unlink(tmpFile, () => undefined);
          const error = new Error("Téléchargement terminé mais fichier introuvable côté serveur.");
          error.kind = "fatal";
          return reject(error);
        }
        if (stat.size > MAX_BYTES) {
          fs.unlink(tmpFile, () => undefined);
          const error = new Error("Vidéo trop lourde (limite : 500 Mo).");
          error.kind = "fatal";
          return reject(error);
        }
        if (stat.size === 0) {
          fs.unlink(tmpFile, () => undefined);
          const error = new Error("Téléchargement vide : la vidéo n'a pas pu être récupérée.");
          error.kind = "fatal";
          return reject(error);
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
        if (stderrText.trim()) log("[yt-dlp]", videoId, attempt.clients, stderrText.trim().slice(0, 500));
      });
    }
  });
}

/** Télécharge la vidéo en mp4 (720p max) dans un fichier temporaire,
 * en essayant les clients YouTube successivement jusqu'au premier succès.
 * Durée totale plafonnée à 5 minutes, quel que soit le nombre de
 * tentatives. Sans cookies, le téléchargement reste fragile : le vrai
 * repli est l'import du fichier depuis YouTube Studio (voir le message
 * d'erreur). */
async function downloadVideo(videoId) {
  const startedAt = Date.now();
  const tmpFile = path.join(
    os.tmpdir(),
    `klipiz-${videoId}-${crypto.randomBytes(8).toString("hex")}.mp4`,
  );
  let lastError = null;
  for (let i = 0; i < PLAYER_CLIENTS.length; i += 1) {
    const attempt = PLAYER_CLIENTS[i];
    const remaining = DOWNLOAD_TIMEOUT_MS - (Date.now() - startedAt);
    if (remaining <= 0) {
      fs.unlink(tmpFile, () => undefined);
      throw new Error("Téléchargement trop long (plus de 5 minutes) : vidéo trop lourde ou connexion trop lente.");
    }
    if (i > 0) {
      log("[yt-dlp]", videoId, `clients ${attempt.clients} : nouvel essai (après ${PLAYER_CLIENTS[i - 1].clients})`);
      await sleep(ATTEMPT_DELAY_MS);
    } else {
      log("[yt-dlp]", videoId, `téléchargement, clients ${attempt.clients}`);
    }
    try {
      return await downloadOnce(videoId, attempt, tmpFile, Math.min(ATTEMPT_TIMEOUT_MS, remaining));
    } catch (e) {
      lastError = e;
      // Blocage anti-robot (ou tentative trop lente, ou réponse YouTube
      // incomplète) : on essaie le client suivant. Toute autre erreur
      // est définitive.
      if (e.kind === "antibot" || e.kind === "timeout" || e.kind === "retry") continue;
      fs.unlink(tmpFile, () => undefined);
      throw e;
    }
  }
  fs.unlink(tmpFile, () => undefined);
  if (lastError && lastError.kind === "timeout") {
    throw new Error("Téléchargement trop long (plus de 5 minutes) : vidéo trop lourde ou connexion trop lente.");
  }
  // Tous les clients ont échoué : on dit la vraie cause (dernier
  // message yt-dlp) au lieu de « vidéo introuvable ». Si la vidéo est
  // vraiment privée ou supprimée, tous les clients renvoient
  // « Video unavailable » et le détail le montre.
  const detail = lastError && lastError.detail ? ` (détail YouTube : ${lastError.detail})` : "";
  if (cookiesConfigured) {
    throw new Error(`YouTube a bloqué le téléchargement sur ce serveur, même avec les cookies : la vidéo n'a pas pu être récupérée après tous les essais${detail}. Essaie ta propre vidéo importée depuis YouTube Studio.`);
  }
  throw new Error(`YouTube demande une vérification anti-robot sur ce serveur : cette vidéo ne peut pas être téléchargée sans cookies${detail}. Essaie ta propre vidéo importée depuis YouTube Studio.`);
}

/** Renvoie les infos d'une vidéo (titre, durée, formats ≤ 720p) sans la
 * télécharger. Même stratégie multi-clients que le téléchargement, mais
 * limitée aux 3 premières combinaisons pour rester rapide. */
async function fetchFormats(videoId) {
  const url = `https://www.youtube.com/watch?v=${videoId}`;
  const attempts = PLAYER_CLIENTS.slice(0, 3);
  let lastAntibot = false;
  for (const attempt of attempts) {
    const result = await new Promise((resolve) => {
      const args = [
        "--no-playlist",
        "--no-warnings",
        "--no-progress",
        ...(cookiesConfigured ? ["--cookies", cookiesPath] : []),
        "--extractor-args",
        `youtube:player_client=${attempt.clients}`,
        ...(attempt.skip ? ["--extractor-args", `youtube:player_skip=${attempt.skip}`] : []),
        "--socket-timeout",
        "30",
        "-J",
        url,
      ];
      execFile(YTDLP_BIN, args, { timeout: 60 * 1000, maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
        if (err) {
          const classified = classifyYtDlpError(String(stderr || ""), Boolean(err.killed));
          return resolve({ error: classified });
        }
        try {
          return resolve({ info: JSON.parse(String(stdout || "{}")) });
        } catch {
          return resolve({ error: { kind: "fatal", message: "Réponse YouTube illisible." } });
        }
      });
    });
    if (result.info) {
      const info = result.info;
      const formats = (info.formats || [])
        .filter((f) => {
          // Vidéo ≤ 720p (mp4/webm) ou audio seul.
          if (f.vcodec && f.vcodec !== "none" && f.height) return f.height <= 720;
          return f.acodec && f.acodec !== "none" && (!f.vcodec || f.vcodec === "none");
        })
        .map((f) => ({
          format_id: f.format_id,
          ext: f.ext,
          height: f.height || null,
          width: f.width || null,
          fps: f.fps || null,
          filesize: f.filesize || null,
          filesize_approx: f.filesize_approx || null,
          vcodec: f.vcodec || null,
          acodec: f.acodec || null,
          note: f.format_note || null,
        }));
      return {
        videoId,
        title: info.title || null,
        duration: info.duration || null,
        uploader: info.uploader || null,
        formats,
      };
    }
    if (result.error && (result.error.kind === "antibot" || result.error.kind === "retry")) {
      lastAntibot = true;
      log("[yt-dlp]", videoId, `formats : blocage sur les clients ${attempt.clients}, essai suivant`);
      continue;
    }
    throw new Error((result.error && result.error.message) || "Vidéo introuvable ou non disponible.");
  }
  if (lastAntibot) {
    throw new Error("YouTube demande une vérification anti-robot sur ce serveur : les formats ne peuvent pas être listés sans cookies.");
  }
  throw new Error("Vidéo introuvable ou non disponible.");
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
        // Nombre de lignes de cookies (jamais les valeurs) : permet de
        // vérifier que le fichier est arrivé complet sur le serveur
        // (le fichier youtube.com seul en contient ~60).
        cookiesCount,
        // Combinaisons de clients YouTube essayées successivement
        // (façon savefrom) ; la première (tv,web_embedded) contourne
        // SABR et expose le 720p séparé, fusionné avec ffmpeg.
        playerClients: PLAYER_CLIENTS.map((a) => a.clients),
      });
    }

    if (req.method === "POST" && req.url === "/formats") {
      if (!checkSecret(req)) {
        return sendJson(res, 401, { error: "Clé du worker invalide." });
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
      try {
        const info = await fetchFormats(videoId);
        return sendJson(res, 200, info);
      } catch (e) {
        log("[formats] échec", videoId, e.message);
        return sendJson(res, 422, { error: e.message || "Formats indisponibles." });
      }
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

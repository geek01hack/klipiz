"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { track } from "@vercel/analytics/react";
import { buildClipPlan, maxClipsFor, type Word } from "../../lib/clipPlan";
import { creditsForSeconds, CREDITS_PER_MINUTE } from "../../lib/pricing";
import { transcribeFile, estimateSeconds, cleanFrenchText, cleanFrenchWords, decodeTo16k, encodeWav16k, SERVER_CHUNK_SECONDS } from "../../lib/transcription";

type Clip = { title: string; start: number; end: number; score: number; caption: string };
type Project = {
  id: string;
  title: string;
  durationSeconds: number;
  sourceType?: string;
  sourceUrl?: string | null;
  clipDuration?: string;
  clips: (Clip & { id: string; position: number })[];
};

const DURATIONS = [
  { id: "auto", label: "Auto" },
  { id: "moins30", label: "< 30 s" },
  { id: "30-60", label: "30-60 s" },
  { id: "60-90", label: "60-90 s" },
] as const;

// Durées affichées avec un espace (« 213 s », jamais « 213s »).
function formatSeconds(n: number): string {
  return `${Math.round(n)} s`;
}

// Titre lisible pour un projet : un nom de fichier brut
// (« macron-9-mai-2022.webm ») devient « Macron 9 mai 2022 ».
// Les titres sans extension vidéo (ex. titres YouTube) sont laissés
// tels quels. Le vrai nom de fichier n'est jamais modifié.
function cleanTitle(title: string): string {
  const m = title.match(/^(.*?)\.(mp4|webm|mov|mkv|avi|m4v|wmv|flv|3gp)$/i);
  if (!m) return title;
  const base = m[1].replace(/[-_]+/g, " ").trim();
  if (!base) return title;
  return base.charAt(0).toUpperCase() + base.slice(1);
}

// Déduplication d'affichage : deux projets identiques (même titre
// nettoyé, même durée, même source) ne s'affichent qu'une fois.
function dedupeProjects(list: Project[]): Project[] {
  const seen = new Set<string>();
  return list.filter((p) => {
    const key = `${cleanTitle(p.title)}|${p.durationSeconds}|${p.sourceType ?? ""}|${p.sourceUrl ?? ""}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export default function StudioPage() {
  const [me, setMe] = useState<any>(undefined);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tab, setTab] = useState<"upload" | "youtube">("upload");
  const [file, setFile] = useState<File | null>(null);
  const [fileUrl, setFileUrl] = useState("");
  const [duration, setDuration] = useState(0);
  const [clipCount, setClipCount] = useState(5);
  const [clipDuration, setClipDuration] = useState<string>("auto");
  const [clips, setClips] = useState<Clip[]>([]);
  const [words, setWords] = useState<Word[]>([]);
  const [transcriptText, setTranscriptText] = useState("");
  const [pasteText, setPasteText] = useState("");
  const [model, setModel] = useState<"tiny" | "base">("base");
  // Mode de transcription (4 déc. 2026) : « local » (Whisper dans le
  // navigateur, fichier jamais envoyé, PAR DÉFAUT) ou « server »
  // (fichier audio envoyé au service Groq, Whisper large-v3). En mode
  // serveur, tout échec retombe sur le local, sans erreur visible.
  const [transcriptionMode, setTranscriptionMode] = useState<"local" | "server">("local");
  // Transcription fraîche (4 déc. 2026) : vraie quand une transcription
  // vient d'être faite dans cette session (mode local, serveur ou texte
  // collé). Sert à forcer la création d'un nouveau projet à la
  // génération : sans ça, la déduplication serveur rouvre l'ancien
  // projet (ancienne transcription) au lieu d'utiliser la nouvelle.
  const [transcriptFresh, setTranscriptFresh] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [ytUrl, setYtUrl] = useState("");
  const [yt, setYt] = useState<any>(null);
  const [workerConfigured, setWorkerConfigured] = useState<boolean | null>(null);
  const [ytDownloading, setYtDownloading] = useState(false);
  const [ytDownloaded, setYtDownloaded] = useState(false);
  const [selected, setSelected] = useState(0);
  const [openedProjectId, setOpenedProjectId] = useState<string | null>(null);
  // Transcription faite (mots horodatés ou texte collé) : sert à
  // l'indicateur d'étapes, qui ne doit pas retomber à l'étape 1 quand
  // on rouvre un projet (la vidéo n'est alors plus chargée, mais la
  // transcription a bien eu lieu).
  const [transcriptDone, setTranscriptDone] = useState(false);
  const [exporting, setExporting] = useState(false);
  // CORRIGÉ (1er déc.) : après une génération, le récapitulatif
  // « Solde après » soustrayait le coût une deuxième fois du solde déjà
  // débité (264 − 66 = 198 affiché au lieu de 264). On mémorise le solde
  // AVANT le débit : tant que les paramètres (durée, nombre, durée des
  // clips) n'ont pas changé, le solde affiché est celui déjà débité.
  const [genSummary, setGenSummary] = useState<{
    cost: number;
    balanceBefore: number;
    duration: number;
    clipCount: number;
    clipDuration: string;
  } | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Les paramètres ont changé : le récapitulatif repart du solde actuel.
  useEffect(() => {
    setGenSummary(null);
  }, [duration, clipCount, clipDuration]);

  async function load() {
    const meRes = await fetch("/api/auth/me").then((r) => r.json()).catch(() => ({}));
    setMe(meRes.user ?? null);
    const pRes = await fetch("/api/projects").then((r) => r.json()).catch(() => ({}));
    if (Array.isArray(pRes.projects)) setProjects(dedupeProjects(pRes.projects));
  }
  useEffect(() => {
    load();
  }, []);

  // Le worker yt-dlp est-il configuré ? (GET /api/youtube/download
  // renvoie juste { configured }, sans exposer l'URL ni le secret.)
  useEffect(() => {
    fetch("/api/youtube/download")
      .then((r) => r.json())
      .then((d) => setWorkerConfigured(Boolean(d.configured)))
      .catch(() => setWorkerConfigured(false));
  }, []);

  const cost = duration > 0 ? creditsForSeconds(duration) : 0;

  function onFile(f: File | undefined) {
    if (!f) return;
    setFile(f);
    setOpenedProjectId(null);
    setWords([]);
    setTranscriptText("");
    setTranscriptFresh(false);
    setClips([]);
    setTranscriptDone(false);
    // CORRIGÉ : l'ancienne URL objet est révoquée (fuite mémoire à chaque
    // nouvel import avant ce correctif).
    if (fileUrl) URL.revokeObjectURL(fileUrl);
    const url = URL.createObjectURL(f);
    setFileUrl(url);
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => setDuration(Math.round(v.duration));
    v.onerror = () => setError("Impossible de lire ce fichier vidéo. Essaie un autre fichier vidéo.");
    v.src = url;
  }

  // Limites de transcription (2 déc. 2026) : Whisper tourne dans le
  // navigateur, en temps presque réel ou plus lentement. Au-delà de
  // 30 minutes, on prévient avant de lancer ; au-delà de 60 minutes,
  // on refuse : il faut découper la vidéo d'abord.
  const TRANSCRIPTION_WARN_SECONDS = 30 * 60;
  const TRANSCRIPTION_MAX_SECONDS = 60 * 60;

  // Transcription serveur (Groq, Whisper large-v3) : on n'envoie
  // jamais la vidéo — Vercel refuse les corps de plus de 4,5 Mo
  // (413 mesuré le 4 déc. 2026 sur une vidéo de 12 Mo : le mode
  // serveur retombait toujours sur le local, sans le dire). On
  // décode l'audio en PCM 16 kHz dans le navigateur, on le découpe
  // en morceaux de ~110 s et on envoie chaque morceau en WAV
  // (~3,5 Mo) à /api/transcribe, en décalant les horodatages.
  // Un morceau sans parole (422) est simplement ignoré. Tout autre
  // échec (clé absente, service indisponible, quota atteint, délai)
  // renvoie null : l'appelant retombe sur le mode local. On ne
  // bloque jamais l'utilisateur pour le service.
  async function transcribeServer(
    f: File,
    onProgress?: (part: number, total: number) => void,
  ): Promise<{ text: string; words: Word[] } | null> {
    let pcm: Float32Array;
    try {
      pcm = await decodeTo16k(f);
    } catch {
      return null;
    }
    const chunkSamples = SERVER_CHUNK_SECONDS * 16000;
    const totalChunks = Math.max(1, Math.ceil(pcm.length / chunkSamples));
    const allWords: Word[] = [];
    for (let i = 0; i < totalChunks; i++) {
      const startSample = i * chunkSamples;
      const chunk = pcm.slice(startSample, Math.min(pcm.length, startSample + chunkSamples));
      const offset = startSample / 16000;
      onProgress?.(i + 1, totalChunks);
      const form = new FormData();
      form.append("file", encodeWav16k(chunk), `audio-partie-${i + 1}.wav`);
      let res: Response;
      try {
        res = await fetch("/api/transcribe", {
          method: "POST",
          body: form,
          signal: AbortSignal.timeout(65000),
        });
      } catch {
        return null;
      }
      // Morceau sans parole détectée : on l'ignore, les autres
      // morceaux sont quand même transcrits.
      if (res.status === 422) continue;
      if (!res.ok) return null;
      const data = await res.json().catch(() => null);
      if (!Array.isArray(data?.words) || data.words.length === 0) return null;
      const ws: Word[] = data.words
        .filter((w: any) => w?.text && Number.isFinite(Number(w.start)) && Number.isFinite(Number(w.end)))
        .map((w: any) => ({
          text: String(w.text),
          start: Number(w.start) + offset,
          end: Number(w.end) + offset,
        }))
        .filter((w: Word) => w.text.length > 0 && w.end > w.start);
      if (ws.length === 0) return null;
      allWords.push(...ws);
    }
    if (allWords.length === 0) return null;
    const cleaned = cleanFrenchWords(allWords);
    return { text: cleanFrenchText(cleaned.map((w) => w.text).join(" ")), words: cleaned };
  }

  async function transcribe() {
    if (!file) return setError("Importe d'abord une vidéo.");
    if (duration > TRANSCRIPTION_MAX_SECONDS) {
      return setError(
        `Ta vidéo dure ${Math.round(duration / 60)} minutes : c'est trop long pour la transcription. Découpe-la en parties de moins de 60 minutes, puis transcris chaque partie.`,
      );
    }
    if (
      duration > TRANSCRIPTION_WARN_SECONDS &&
      !window.confirm(
        `Ta vidéo dure ${Math.round(duration / 60)} minutes : la transcription peut prendre très longtemps, surtout sur téléphone. Continuer quand même ?`,
      )
    ) {
      return;
    }
    setError("");
    setBusy(true);
    // Repli serveur → local (4 déc. 2026) : si le service renforcé ne
    // répond pas, on transcrit sur l'appareil — et on le DIT dans le
    // message final. Avant, le message de fin du mode local (« Ton
    // fichier n'a jamais quitté ton appareil ») écrasait l'avertissement
    // et laissait croire que le service avait servi.
    let fellBack = false;
    try {
      // Mode « Qualité renforcée » : on essaie le service d'abord.
      if (transcriptionMode === "server") {
        setStatus("Envoi au service de transcription… Ton fichier audio est envoyé au service (Groq) pour être transcrit.");
        const server = await transcribeServer(file, (part, total) =>
          setStatus(`Envoi au service de transcription… partie ${part}/${total}. Ton fichier audio est envoyé au service (Groq) pour être transcrit.`),
        );
        if (server) {
          setWords(server.words);
          setTranscriptDone(true);
          setTranscriptText(server.text);
          setTranscriptFresh(true);
          setStatus(`Transcription terminée (${server.words.length} mots, modèle renforcé). Ton fichier audio a été envoyé au service (Groq) pour être transcrit.`);
          const plan = buildClipPlan(duration, clipCount, clipDuration as any, server.words);
          setClips(plan);
          return;
        }
        // Repli automatique : le service n'a pas répondu (pas de clé,
        // quota atteint, fichier trop gros…), on transcrit sur
        // l'appareil. Aucune erreur technique affichée, mais le
        // message final le dira clairement (voir fellBack ci-dessous).
        fellBack = true;
        setStatus("Le service renforcé n'a pas répondu : transcription sur ton appareil à la place, ton fichier ne part pas sur un serveur.");
      }
      const est = estimateSeconds(duration, model, /iPhone|Android/i.test(navigator.userAgent));
      setStatus(`Transcription en cours, environ ${formatSeconds(est)}. La première fois, la préparation prend un peu plus de temps.`);
      const result = await transcribeFile(file, model, (step) => setStatus(step));
      setWords(result.words);
      setTranscriptDone(true);
      setTranscriptText(result.text);
      setTranscriptFresh(true);
      setStatus(
        fellBack
          ? `Transcription terminée (${result.words.length} mots, sur ton appareil). Le service renforcé n'a pas répondu : on a transcrit sur ton appareil, ton fichier n'a jamais quitté ton appareil.`
          : `Transcription terminée (${result.words.length} mots). Ton fichier n'a jamais quitté ton appareil.`,
      );
      const plan = buildClipPlan(duration, clipCount, clipDuration as any, result.words);
      setClips(plan);
    } catch (e: any) {
      setError("Transcription impossible. Essaie le modèle rapide, ou colle ton texte en secours.");
    } finally {
      setBusy(false);
    }
  }

  function usePastedText() {
    if (!pasteText.trim()) return setError("Colle d'abord ton texte.");
    // Nettoyage typographique français (2 déc. 2026) : le texte collé
    // peut lui aussi contenir des espaces devant les apostrophes.
    const cleaned = cleanFrenchText(pasteText.trim());
    const raw = cleaned.split(/\s+/);
    const fake: Word[] = raw.map((t, i) => ({
      text: t,
      start: (i / raw.length) * duration,
      end: ((i + 1) / raw.length) * duration,
    }));
    setWords(fake);
    setTranscriptDone(true);
    setTranscriptText(cleaned);
    setTranscriptFresh(true);
    setClips(buildClipPlan(duration, clipCount, clipDuration as any, fake));
    setStatus("Texte utilisé comme transcription. Les sous-titres seront moins précis.");
  }

  function previewPlan() {
    if (!duration) return setError("Importe une vidéo ou analyse une URL YouTube d'abord.");
    setClips(buildClipPlan(duration, clipCount, clipDuration as any, words.length ? words : undefined));
    setStatus(words.length ? "Clips calculés sur les paroles." : "Clips calculés sans transcription (indicatif).");
  }

  // Rouvrir un projet enregistré : ses clips, leurs sous-titres et sa
  // durée sont en base, on les recharge dans le studio. La vidéo
  // elle-même n'est pas conservée (seul son titre l'est) : pour voir
  // l'aperçu et exporter, il faut réimporter le fichier vidéo.
  function openProject(p: Project) {
    const converted = p.clips.map(toClientClip).filter((c: Clip | null): c is Clip => c !== null);
    if (converted.length === 0) return setError("Ce projet n'a plus de clips valides. Génère de nouveaux clips.");
    if (fileUrl) URL.revokeObjectURL(fileUrl);
    setFile(null);
    setFileUrl("");
    setYt(null);
    setYtDownloaded(false);
    setWords([]);
    setTranscriptText("");
    setTranscriptFresh(false);
    setClips(converted);
    // Les sous-titres des clips prouvent qu'une transcription a eu lieu
    // (sans transcription, les sous-titres sont vides) : les étapes 1, 2
    // et 3 sont alors cochées, et l'étape en cours est la 4.
    setTranscriptDone(converted.some((c) => c.caption && c.caption.trim().length > 0));
    setDuration(p.durationSeconds);
    setClipCount(Math.max(1, Math.min(10, converted.length)));
    if (["auto", "moins30", "30-60", "60-90"].includes((p as any).clipDuration)) {
      setClipDuration((p as any).clipDuration);
    }
    setSelected(0);
    setGenSummary(null);
    setOpenedProjectId(p.id);
    setTab("upload");
    setError("");
    setStatus(`Projet « ${cleanTitle(p.title)} » rouvert : ses ${converted.length} clips et leurs sous-titres sont là. Pour voir l'aperçu et exporter, importe le fichier vidéo.`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // CORRIGÉ (1er déc.) : le serveur renvoie les clips avec les champs
  // Prisma startSecond / endSecond, pas start / end. L'ancienne version
  // faisait setClips(data.project.clips) tel quel : c.start était
  // undefined, Math.round(undefined) = NaN, d'où l'affichage
  // « NaNs → NaNs » juste après la génération. On convertit ici, et on
  // refuse tout clip dont les bornes ne sont pas des nombres finis.
  function toClientClip(c: any): Clip | null {
    const start = Number(c?.startSecond ?? c?.start);
    const end = Number(c?.endSecond ?? c?.end);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
    return {
      title: String(c?.title || "Moment"),
      start,
      end,
      score: Number.isFinite(Number(c?.score)) ? Number(c.score) : 60,
      caption: cleanFrenchText(String(c?.caption || "")),
    };
  }

  async function generate() {
    if (!duration) return setError("Importe une vidéo ou analyse une URL YouTube d'abord.");
    // CORRIGÉ (2 déc. 2026) : on refuse AVANT tout débit si le nombre
    // de clips demandé est impossible sur une vidéo aussi courte (les
    // clips ne se chevauchent pas, 5 s minimum chacun). Le serveur
    // refait le même contrôle avant de débiter.
    const maxClips = maxClipsFor(duration);
    if (clipCount > maxClips) {
      return setError(
        `Impossible de faire ${clipCount} clips distincts sur une vidéo de ${formatSeconds(duration)} (maximum : ${maxClips} clips de 5 s minimum). Choisis moins de clips, ou une vidéo plus longue. Aucun crédit n'a été débité.`,
      );
    }
    setError("");
    setBusy(true);
    const balanceBefore = me?.totalCredits ?? 0;
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: file ? cleanTitle(file.name) : yt?.title || "Vidéo sans titre",
          sourceType: tab,
          sourceUrl: tab === "youtube" ? ytUrl : undefined,
          durationSeconds: duration,
          clipCount,
          clipDuration,
          words: words.length ? words : undefined,
          // Transcription fraîche (4 déc. 2026) : une nouvelle
          // transcription vient d'être faite — on crée un nouveau
          // projet avec ces mots, au lieu de rouvrir l'ancien projet
          // (ancienne transcription) sans nouveau débit.
          forceNew: transcriptFresh,
        }),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.error || "Génération impossible.");
      if (!Array.isArray(data.project?.clips)) return setError("Génération impossible, réessaie.");
      const converted = data.project.clips.map(toClientClip).filter((c: Clip | null): c is Clip => c !== null);
      if (converted.length === 0) return setError("Génération impossible, réessaie.");
      // Projet déjà existant : le serveur l'a renvoyé sans nouveau débit.
      if (data.existing) {
        setClips(converted);
        setOpenedProjectId(data.project.id);
        setGenSummary({ cost: 0, balanceBefore: me?.totalCredits ?? 0, duration, clipCount, clipDuration });
        setStatus("Ce projet existe déjà : on l'a rouvert, sans nouveau débit.");
        await load();
        window.dispatchEvent(new Event("klipiz:credits-changed"));
        return;
      }
      setClips(converted);
      setOpenedProjectId(null);
      setTranscriptFresh(false);
      setGenSummary({ cost: data.cost, balanceBefore, duration, clipCount, clipDuration });
      setStatus(`Clips générés, ${data.cost} crédits débités. Score indicatif, à vérifier sur tes vidéos.`);
      // Analytics (Vercel, sans cookie) : compter les générations.
      track("generation", { clips: clipCount, durationSeconds: Math.round(duration) });
      await load();
      // L'en-tête affiche le solde : on le prévient de se rafraîchir.
      window.dispatchEvent(new Event("klipiz:credits-changed"));
    } finally {
      setBusy(false);
    }
  }

  async function analyzeYoutube() {
    if (!ytUrl.trim()) return setError("Colle une URL YouTube.");
    setError("");
    setBusy(true);
    setYt(null);
    try {
      const res = await fetch("/api/youtube/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: ytUrl }),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.error || "Analyse impossible.");
      if (!data.durationSeconds || data.durationSeconds <= 0) {
        return setError("Vidéo trouvée, mais sa durée est inconnue : impossible de calculer les clips et le coût. Essaie une autre vidéo.");
      }
      setYt(data);
      setDuration(Math.round(data.durationSeconds || 0));
      // Nettoyage typographique français (2 déc. 2026).
      const ws: Word[] = cleanFrenchWords(
        (data.segments || []).map((s: any) => ({
          text: s.text,
          start: s.start,
          end: s.start + (s.dur || 1),
        })),
      );
      setWords(ws);
      setTranscriptDone(true);
      setTranscriptText(ws.map((w) => w.text).join(" "));
      setClips(buildClipPlan(data.durationSeconds || 0, clipCount, clipDuration as any, ws));
      setStatus(`Vidéo trouvée : « ${data.title} », ${formatSeconds(data.durationSeconds)}, avec sous-titres.`);
    } finally {
      setBusy(false);
    }
  }

  // Télécharge la vidéo YouTube analysée via le worker yt-dlp, puis la
  // met dans le flux normal (fichier importé) : transcription Whisper,
  // génération de clips, export. Sans worker configuré, la route
  // renvoie 501 et on garde le message d'import depuis YouTube Studio.
  async function downloadYoutube() {
    if (!yt?.videoId) return setError("Analyse d'abord une URL YouTube.");
    setError("");
    setBusy(true);
    setYtDownloading(true);
    try {
      const res = await fetch("/api/youtube/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoId: yt.videoId }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        return setError(data.error || "On n'a pas pu récupérer cette vidéo. Réessaie, ou importe ton fichier.");
      }
      const blob = await res.blob();
      if (!blob.size) return setError("On n'a pas pu récupérer cette vidéo. Réessaie, ou importe ton fichier.");
      const f = new File([blob], `${yt.videoId}.mp4`, { type: "video/mp4" });
      onFile(f);
      // onFile efface les mots et les clips : on remet ceux de l'analyse
      // YouTube (sous-titres déjà récupérés, rien n'est perdu).
      // Nettoyage typographique français (2 déc. 2026).
      const ws: Word[] = cleanFrenchWords(
        (yt.segments || []).map((s: any) => ({
          text: s.text,
          start: s.start,
          end: s.start + (s.dur || 1),
        })),
      );
      setWords(ws);
      setTranscriptDone(true);
      setTranscriptText(ws.map((w) => w.text).join(" "));
      setClips(buildClipPlan(duration, clipCount, clipDuration as any, ws));
      setYtDownloaded(true);
      // CORRIGÉ (2 déc. 2026) : après le téléchargement, on restait sur
      // l'onglet YouTube, où l'élément vidéo (videoRef) n'existe pas :
      // l'export répondait « Export disponible seulement pour une vidéo
      // importée ». On bascule sur l'onglet Importer, où la vidéo
      // téléchargée est chargée comme un fichier importé : l'export
      // (image + son) est alors possible.
      setTab("upload");
      setStatus("Vidéo récupérée et prête. Tu peux maintenant la transcrire et exporter les clips.");
    } finally {
      setBusy(false);
      setYtDownloading(false);
    }
  }

  function updateCaption(i: number, text: string) {
    setClips((cs) => cs.map((c, j) => (j === i ? { ...c, caption: text } : c)));
  }

  // Export du clip : MP4 1080p quand le navigateur le permet, WebM sinon.
  // - Safari (iPhone / Mac) : MediaRecorder sait enregistrer en MP4
  //   (video/mp4, H.264 + AAC) — c'est le chemin principal sur téléphone.
  // - Chrome / Edge / Firefox récents : WebCodecs (VideoEncoder +
  //   AudioEncoder) + mp4-muxer, qui fabrique un vrai MP4 dans le
  //   navigateur, sans envoyer le fichier sur un serveur.
  // - Autres navigateurs : repli WebM 9:16 1080p (comme avant), avec un
  //   message honnête qui le dit. L'export ne plante jamais pour le
  //   format : tout échec du chemin MP4 retombe sur le WebM.
  // Dans tous les cas : 1080×1920, son de la vidéo source quand elle en
  // a une, sous-titres mot à mot, filigrane gratuit seulement.
  function mp4RecorderSupported(): boolean {
    if (typeof MediaRecorder === "undefined" || !MediaRecorder.isTypeSupported) return false;
    return (
      MediaRecorder.isTypeSupported("video/mp4;codecs=avc1.42E01E,mp4a.40.2") ||
      MediaRecorder.isTypeSupported("video/mp4")
    );
  }

  function webCodecsMp4Supported(): boolean {
    const w = window as any;
    return (
      typeof VideoEncoder !== "undefined" &&
      typeof AudioEncoder !== "undefined" &&
      typeof w.MediaStreamTrackProcessor !== "undefined"
    );
  }

  // Dessin d'une image du clip sur le canvas 1080×1920 : vidéo recadrée
  // 9:16 + sous-titre (mot à mot quand les mots horodatés existent).
  // Partagé par les deux chemins d'export (MediaRecorder et WebCodecs).
  function makeDraw(
    canvas: HTMLCanvasElement,
    ctx: CanvasRenderingContext2D,
    video: HTMLVideoElement,
    clip: Clip,
    clipWords: Word[],
    isFree: boolean,
  ) {
    return () => {
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      const scale = Math.max(canvas.width / vw, canvas.height / vh);
      const dw = vw * scale;
      const dh = vh * scale;
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(video, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
      // Filigrane discret, comptes gratuits seulement.
      if (isFree) {
        ctx.fillStyle = "rgba(255,255,255,0.55)";
        ctx.font = "bold 44px system-ui, sans-serif";
        ctx.textAlign = "right";
        ctx.fillText("Klipiz", 1040, 80);
      }
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillRect(40, 1560, 1000, 220);
      ctx.textAlign = "center";
      if (clipWords.length > 0) {
        // Mot à mot : le mot en cours est en jaune, les autres en blanc.
        const t = video.currentTime;
        let active = clipWords.findIndex((w) => t >= w.start && t < w.end);
        if (active < 0) {
          active = clipWords.findIndex((w) => w.end > t);
          if (active < 0) active = clipWords.length - 1;
        }
        let from = Math.max(0, active - 1);
        let to = Math.min(clipWords.length, active + 4);
        ctx.font = "bold 60px system-ui, sans-serif";
        const measure = (a: number, b: number) =>
          clipWords.slice(a, b).reduce((sum, w) => sum + ctx.measureText(w.text).width + 24, -24);
        while (to - from > 1 && measure(from, to) > 920) to -= 1;
        while (to - from > 1 && measure(from, to) > 920) from += 1;
        let x = 540 - measure(from, to) / 2;
        ctx.textAlign = "left";
        for (let k = from; k < to; k++) {
          const w = clipWords[k];
          ctx.fillStyle = k === active ? "#ffc800" : "#fff";
          ctx.fillText(w.text, x, 1690);
          x += ctx.measureText(w.text).width + 24;
        }
      } else {
        ctx.fillStyle = "#fff";
        ctx.font = "bold 60px system-ui, sans-serif";
        const text = (clip.caption || clip.title).slice(0, 90);
        ctx.fillText(text, 540, 1690, 960);
      }
    };
  }

  // Prépare la lecture du clip : positionne la vidéo au début, vérifie
  // les métadonnées, lance la lecture. Utilisé par les deux chemins.
  async function startClipPlayback(video: HTMLVideoElement, clip: Clip) {
    video.currentTime = clip.start;
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("La vidéo ne se positionne pas sur le début du clip. Réessaie.")), 5000);
      video.onseeked = () => {
        clearTimeout(timer);
        resolve();
      };
      video.onerror = () => {
        clearTimeout(timer);
        reject(new Error("Impossible de lire cette vidéo pour l'export."));
      };
    });
    if (!video.videoWidth || !video.videoHeight) {
      throw new Error("Impossible de préparer cette vidéo pour l'export.");
    }
    await video.play().catch(() => {
      throw new Error("La lecture a été bloquée. Clique sur la vidéo puis réessaie l'export.");
    });
  }

  // Piste audio de la vidéo source (captureStream), ou null si le
  // navigateur ne sait pas la capturer. La vidéo ne doit pas être
  // muette, sinon la piste capturée est vide.
  function captureAudioTrack(video: HTMLVideoElement): MediaStreamTrack | null {
    const mediaEl = video as HTMLVideoElement & {
      captureStream?: () => MediaStream;
      mozCaptureStream?: () => MediaStream;
    };
    const capture = mediaEl.captureStream || mediaEl.mozCaptureStream;
    if (!capture) return null;
    try {
      video.muted = false;
      video.volume = 1;
      const stream = capture.call(video);
      return stream.getAudioTracks()[0] || null;
    } catch {
      return null;
    }
  }

  // Chemin MediaRecorder (WebM, ou MP4 sur Safari) : on rejoue le clip,
  // on dessine sur le canvas, on enregistre image + son.
  async function recordWithMediaRecorder(
    clip: Clip,
    video: HTMLVideoElement,
    format: "mp4" | "webm",
  ): Promise<{ blob: Blob; hasAudio: boolean }> {
    const isFree = me?.plan === "free";
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext("2d")!;
    const clipWords = words.filter((w) => w.end > clip.start && w.start < clip.end);
    const draw = makeDraw(canvas, ctx, video, clip, clipWords, isFree);
    const canvasStream = canvas.captureStream(30);
    const combinedStream = new MediaStream(canvasStream.getVideoTracks());
    let hasAudio = false;
    const audioTrack = captureAudioTrack(video);
    if (audioTrack) {
      combinedStream.addTrack(audioTrack);
      hasAudio = true;
    }
    const mimeType =
      format === "mp4"
        ? MediaRecorder.isTypeSupported("video/mp4;codecs=avc1.42E01E,mp4a.40.2")
          ? "video/mp4;codecs=avc1.42E01E,mp4a.40.2"
          : "video/mp4"
        : MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")
          ? "video/webm;codecs=vp8,opus"
          : "video/webm";
    const rec = new MediaRecorder(combinedStream, { mimeType });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const done = new Promise<void>((resolve) => (rec.onstop = () => resolve()));
    await startClipPlayback(video, clip);
    rec.start();
    const timer = setInterval(draw, 1000 / 30);
    const exportSeconds = clip.end - clip.start;
    await new Promise<void>((resolve) => setTimeout(resolve, exportSeconds * 1000));
    clearInterval(timer);
    video.pause();
    rec.stop();
    await done;
    return { blob: new Blob(chunks, { type: format === "mp4" ? "video/mp4" : "video/webm" }), hasAudio };
  }

  // Chemin WebCodecs + mp4-muxer (Chrome / Edge / Firefox récents) :
  // chaque image du canvas est encodée en H.264, l'audio en AAC, puis
  // le tout est assemblé en MP4 dans le navigateur. Le fichier ne part
  // sur aucun serveur. En cas d'échec, l'appelant retombe sur le WebM.
  async function recordMp4WebCodecs(
    clip: Clip,
    video: HTMLVideoElement,
  ): Promise<{ blob: Blob; hasAudio: boolean }> {
    const { Muxer, ArrayBufferTarget } = await import("mp4-muxer");
    const isFree = me?.plan === "free";
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext("2d")!;
    const clipWords = words.filter((w) => w.end > clip.start && w.start < clip.end);
    const draw = makeDraw(canvas, ctx, video, clip, clipWords, isFree);

    // Codec vidéo H.264 supporté par ce navigateur (profil le plus large d'abord).
    let videoCodec = "";
    for (const c of ["avc1.640028", "avc1.4d0028", "avc1.42E01E"]) {
      try {
        const sup = await VideoEncoder.isConfigSupported({
          codec: c,
          width: 1080,
          height: 1920,
          bitrate: 8_000_000,
          framerate: 30,
        });
        if (sup.supported) {
          videoCodec = c;
          break;
        }
      } catch {
        // Codec non supporté : on essaie le suivant.
      }
    }
    if (!videoCodec) throw new Error("Aucun codec vidéo H.264 supporté par ce navigateur.");

    // Audio : piste capturée + réglages réels (fréquence, canaux).
    const audioTrack = captureAudioTrack(video);
    let sampleRate = 48000;
    let channelCount = 2;
    let hasAudio = false;
    if (audioTrack) {
      const settings = audioTrack.getSettings() as { sampleRate?: number; channelCount?: number };
      if (settings?.sampleRate) sampleRate = settings.sampleRate;
      if (settings?.channelCount) channelCount = settings.channelCount;
      try {
        const sup = await AudioEncoder.isConfigSupported({
          codec: "mp4a.40.2",
          sampleRate,
          numberOfChannels: channelCount,
          bitrate: 128000,
        });
        hasAudio = sup.supported;
      } catch {
        hasAudio = false;
      }
    }

    const muxer = new Muxer({
      target: new ArrayBufferTarget(),
      video: { codec: "avc", width: 1080, height: 1920 },
      ...(hasAudio ? { audio: { codec: "aac", sampleRate, numberOfChannels: channelCount } } : {}),
      fastStart: "in-memory",
    });

    let encodeError: Error | null = null;
    const videoEncoder = new VideoEncoder({
      output: (chunk, meta) => {
        try {
          muxer.addVideoChunk(chunk, meta);
        } catch (e: any) {
          encodeError = e;
        }
      },
      error: (e) => {
        encodeError = e as Error;
      },
    });
    videoEncoder.configure({ codec: videoCodec, width: 1080, height: 1920, bitrate: 8_000_000, framerate: 30 });

    let audioEncoder: AudioEncoder | null = null;
    if (hasAudio) {
      audioEncoder = new AudioEncoder({
        output: (chunk, meta) => {
          try {
            muxer.addAudioChunk(chunk, meta);
          } catch (e: any) {
            encodeError = e;
          }
        },
        error: (e) => {
          encodeError = e as Error;
        },
      });
      audioEncoder.configure({ codec: "mp4a.40.2", sampleRate, numberOfChannels: channelCount, bitrate: 128000 });
    }

    await startClipPlayback(video, clip);
    const exportSeconds = clip.end - clip.start;
    let stopped = false;
    let frameCount = 0;
    let lastVideoTs = -1;

    // Lecture audio : chaque échantillon capturé est encodé en AAC.
    // On arrête la lecture quand le clip se termine.
    let audioReader: { cancel: () => void } | null = null;
    const audioPromise = (async () => {
      if (!audioTrack || !audioEncoder) return;
      try {
        const Processor = (window as any).MediaStreamTrackProcessor;
        const processor = new Processor({ track: audioTrack });
        const reader = processor.readable.getReader();
        audioReader = reader;
        for (;;) {
          if (stopped) break;
          const { done, value } = await reader.read();
          if (done || !value) break;
          const audioData = value as AudioData;
          try {
            if (!stopped) audioEncoder.encode(audioData);
          } finally {
            audioData.close();
          }
        }
      } catch {
        // Lecture audio interrompue : on continue avec la vidéo seule.
      } finally {
        try {
          audioReader?.cancel();
        } catch {
          // Déjà annulé.
        }
      }
    })();

    const timer = setInterval(() => {
      draw();
      if (encodeError) return;
      // Encodage de l'image du canvas (une image sur deux si le
      // téléphone est trop lent : on ne bloque jamais l'affichage).
      void (async () => {
        try {
          const ts = Math.round((video.currentTime - clip.start) * 1e6);
          if (ts <= lastVideoTs) return;
          lastVideoTs = ts;
          const bitmap = await createImageBitmap(canvas);
          try {
            // VideoEncoder veut un VideoFrame (pas un ImageBitmap) : on
            // l'enveloppe avec le bon horodatage (microsecondes).
            const frame = new VideoFrame(bitmap, { timestamp: ts });
            try {
              videoEncoder.encode(frame, { keyFrame: frameCount === 0 || frameCount % 60 === 0 });
              frameCount += 1;
            } finally {
              frame.close();
            }
          } finally {
            bitmap.close();
          }
        } catch {
          // Image ratée : on continue, la suivante compensera.
        }
      })();
    }, 1000 / 30);

    await new Promise<void>((resolve) => setTimeout(resolve, exportSeconds * 1000));
    stopped = true;
    clearInterval(timer);
    video.pause();
    try {
      audioReader?.cancel();
    } catch {
      // Déjà annulé.
    }
    await audioPromise.catch(() => undefined);
    await videoEncoder.flush().catch(() => undefined);
    if (audioEncoder) await audioEncoder.flush().catch(() => undefined);
    videoEncoder.close();
    audioEncoder?.close();
    if (encodeError) throw encodeError;
    muxer.finalize();
    return { blob: new Blob([muxer.target.buffer], { type: "video/mp4" }), hasAudio };
  }

  async function exportClip(i: number) {
    const clip = clips[i];
    const video = videoRef.current;
    if (!clip || !video || !fileUrl) {
      return setError("Pour exporter, importe d'abord le fichier vidéo.");
    }
    setExporting(true);
    setError("");
    try {
      const isFree = me?.plan === "free";
      const exportSeconds = clip.end - clip.start;
      let format: "mp4" | "webm" = "webm";
      let fallbackNote = "";
      let result: { blob: Blob; hasAudio: boolean };
      if (mp4RecorderSupported()) {
        // Safari (iPhone / Mac) : MP4 direct avec MediaRecorder.
        format = "mp4";
        result = await recordWithMediaRecorder(clip, video, "mp4");
      } else if (webCodecsMp4Supported()) {
        // Chrome / Edge / Firefox récents : MP4 via WebCodecs + mp4-muxer.
        format = "mp4";
        try {
          result = await recordMp4WebCodecs(clip, video);
        } catch {
          // Repli : l'export ne doit jamais échouer pour le format.
          fallbackNote = " Ton navigateur ne pouvait pas faire le format habituel : le clip est dans un autre format compatible.";
          format = "webm";
          result = await recordWithMediaRecorder(clip, video, "webm");
        }
      } else {
        result = await recordWithMediaRecorder(clip, video, "webm");
      }
      const ext = format === "mp4" ? "mp4" : "webm";
      const a = document.createElement("a");
      a.href = URL.createObjectURL(result.blob);
      a.download = `klipiz-clip-${i + 1}.${ext}`;
      a.click();
      setStatus(
        `Clip exporté (${formatSeconds(exportSeconds)}, ${result.hasAudio ? "avec le son" : "sans son — ta vidéo n'a pas de son"}, avec sous-titres${isFree ? ", filigrane Klipiz (compte gratuit)" : ""})${fallbackNote}.`,
      );
      // Analytics (Vercel, sans cookie) : compter les exports.
      track("export", { clipSeconds: Math.round(exportSeconds), format });
    } catch (e: any) {
      setError("Export impossible. Réessaie, ou essaie avec une autre vidéo.");
    } finally {
      setExporting(false);
    }
  }

  if (me === undefined) {
    return (
      <div className="py-12">
        <h1 className="font-display text-2xl font-bold">Studio</h1>
        <p className="mt-4 text-dim">Chargement de ton compte…</p>
      </div>
    );
  }

  if (me === null) {
    return (
      <div className="py-12">
        <h1 className="font-display text-2xl font-bold">Studio</h1>
        <p className="mt-4">
          Connecte-toi pour utiliser le studio.{" "}
          <Link className="font-semibold text-accent underline" href="/login">Se connecter</Link> ou{" "}
          <Link className="font-semibold text-accent underline" href="/inscription">créer un compte gratuit (330 crédits)</Link>.
        </p>
      </div>
    );
  }

  // Étape en cours dans le studio (pour l'indicateur d'étapes).
  // Un projet rouvert compte comme une vidéo + une transcription :
  // ses clips sont là, donc les étapes 1, 2 et 3 sont cochées et
  // l'étape en cours est la 4 (exporter), même sans fichier chargé.
  const hasVideo = Boolean(file || yt) || clips.length > 0;
  const hasTranscript = transcriptDone || words.length > 0;
  const step = clips.length > 0 ? 4 : hasTranscript ? 3 : hasVideo ? 2 : 1;

  const current = clips[selected];

  return (
    <div className="py-8">
      <header>
        <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-accent">Ton espace de travail</p>
        <h1 className="mt-1 font-display text-3xl font-bold">Studio</h1>
        <p className="mt-1 text-sm text-dim">Importe ta vidéo, transcris-la, choisis tes clips, exporte.</p>
      </header>

      <ol className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Étapes du studio">
        {[
          { n: 1, label: "Ta vidéo", done: hasVideo },
          { n: 2, label: "Transcription", done: hasTranscript },
          { n: 3, label: "Tes clips", done: clips.length > 0 },
          { n: 4, label: "Exporter", done: false },
        ].map((s) => {
          const active = step === s.n;
          return (
            <li
              key={s.n}
              aria-current={active ? "step" : undefined}
              className={`flex items-center gap-2.5 rounded-[14px] border px-3.5 py-3 text-sm ${
                s.done || active ? "border-accent bg-surface" : "border-border bg-surface2"
              }`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${
                  s.done || active ? "bg-accent text-accentText" : "bg-surface text-dim"
                }`}
              >
                {s.done ? "✓" : s.n}
              </span>
              <span className={`font-semibold ${s.done || active ? "text-text" : "text-dim"}`}>{s.label}</span>
            </li>
          );
        })}
      </ol>

      {error && (
        <p role="alert" className="mt-4 break-words rounded-[14px] border border-coral px-4 py-3 text-sm font-semibold text-coral">
          {error}
        </p>
      )}
      {status && !error && (
        <p className="mt-4 break-words rounded-[14px] border border-border bg-surface2 px-4 py-3 text-sm text-dim">{status}</p>
      )}

      <div className="mt-4 rounded-[14px] border border-border bg-surface2 p-4 text-sm">
        <p className="font-bold">Ce qu&apos;on peut faire avec une URL YouTube aujourd&apos;hui</p>
        <p className="mt-1">
          Récupérer le titre, la durée et les sous-titres déjà présents, gratuitement.{" "}
          {workerConfigured
            ? "Tu peux aussi récupérer la vidéo ici pour la transcrire et exporter les clips, comme un fichier importé."
            : "La récupération directe n'est pas disponible pour l'instant : télécharge ta propre vidéo depuis YouTube Studio, puis importe-la ici."}{" "}
          Récupérer une vidéo dépend de ses droits et des conditions YouTube : le plus sûr reste tes propres vidéos.
        </p>
      </div>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        <aside className="min-w-0 space-y-6">
          <section aria-label="Ta vidéo" className="rounded-[18px] border border-border bg-surface p-5 sm:p-6">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-display text-lg font-bold">
                <span className="text-accent">1</span> · Ta vidéo
              </h2>
              <span className="truncate text-xs text-dim">{file ? file.name : yt ? "YouTube" : ""}</span>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button onClick={() => setTab("upload")} className={`rounded-full px-4 py-2 font-semibold ${tab === "upload" ? "bg-accent text-accentText" : "bg-surface2 border border-border"}`}>Importer un fichier</button>
              <button onClick={() => setTab("youtube")} className={`rounded-full px-4 py-2 font-semibold ${tab === "youtube" ? "bg-accent text-accentText" : "bg-surface2 border border-border"}`}>URL YouTube</button>
            </div>

      {tab === "upload" ? (
        <div className="mt-5">
          {/* Champ fichier personnalisé : le champ natif du navigateur
              tronquait « Aucun fichier sélectionné » dans cette colonne
              étroite. Ici le nom du fichier s'affiche sur sa propre ligne,
              avec retour à la ligne. */}
          <label className="block cursor-pointer rounded-[14px] border border-dashed border-border bg-surface2 p-4 text-sm">
            <span className="inline-block rounded-full bg-accent px-4 py-2 font-bold text-accentText">Choisir une vidéo</span>
            <span className="mt-2 block break-words font-normal text-dim">
              {file ? file.name : "Aucun fichier sélectionné"}
            </span>
            <input className="hidden" type="file" accept="video/*" onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
          {file && <p className="mt-3 text-sm">Durée : {formatSeconds(duration)}</p>}
          {fileUrl && (
            <>
              <p className="mt-4 text-sm font-semibold">Ta vidéo source</p>
              <video ref={videoRef} src={fileUrl} controls className="mt-2 max-h-64 w-full rounded bg-black" />
            </>
          )}
        </div>
      ) : (
        <div className="mt-5">
          <label className="block text-sm font-semibold">
            URL YouTube
            <input className="mt-2 w-full rounded-lg border border-border bg-surface2 px-3 py-2.5 text-sm" placeholder="https://www.youtube.com/watch?v=…" value={ytUrl} onChange={(e) => setYtUrl(e.target.value)} />
          </label>
          <button onClick={analyzeYoutube} disabled={busy} className="mt-3 rounded-full bg-accent px-5 py-2.5 font-bold text-accentText disabled:opacity-50">
            Analyser cette vidéo (gratuit, en test)
          </button>
          {yt && <p className="mt-2 rounded-lg border border-accent px-4 py-3 text-sm">« {yt.title} » — {formatSeconds(yt.durationSeconds)} — sous-titres : oui.</p>}
          {yt && workerConfigured && (
            <button onClick={downloadYoutube} disabled={busy} className="mt-3 rounded-full bg-accent px-5 py-2.5 font-bold text-accentText disabled:opacity-50">
              {ytDownloading ? "Récupération en cours…" : ytDownloaded ? "Vidéo récupérée — récupérer à nouveau" : "Récupérer la vidéo (pour exporter les clips)"}
            </button>
          )}
          {yt && workerConfigured && (
            <p className="mt-2 text-xs text-dim">On récupère ta vidéo, puis elle est transcrite ici, comme un fichier importé.</p>
          )}
          {ytDownloading && <p className="mt-2 text-sm text-dim">Récupération en cours : ça peut prendre quelques minutes. Ne ferme pas la page.</p>}
          {/récupérer cette vidéo/i.test(error) && (
            <div className="mt-3 rounded-[14px] border border-coral bg-surface2 p-4 text-sm">
              <p className="font-bold">On n&apos;a pas pu récupérer cette vidéo — voici le chemin qui marche</p>
              <p className="mt-1 text-dim">
                YouTube bloque parfois la récupération : même en réessayant,
                ça peut rester bloqué. La solution fiable, c&apos;est ta propre vidéo, depuis YouTube Studio :
              </p>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-dim">
                <li>Ouvre <strong className="text-text">YouTube Studio</strong> sur ton ordinateur ou ton téléphone.</li>
                <li>Va dans <strong className="text-text">Contenu</strong>, trouve ta vidéo.</li>
                <li>Sur la vidéo, touche les <strong className="text-text">trois points ⋮</strong>, puis <strong className="text-text">Télécharger</strong>.</li>
                <li>Reviens ici, onglet <strong className="text-text">Importer un fichier</strong>, et importe le fichier téléchargé.</li>
              </ol>
              <button onClick={downloadYoutube} disabled={busy} className="mt-3 rounded-full border border-border px-4 py-2 text-sm font-semibold disabled:opacity-50">
                Réessayer quand même
              </button>
            </div>
          )}
        </div>
      )}
          </section>

          <section aria-label="Transcription" className="rounded-[18px] border border-border bg-surface p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold">
              <span className="text-accent">2</span> · Transcription
            </h2>
            <p className="mt-1 text-sm text-dim">Gratuite — choisis comment ta vidéo est transcrite.</p>
            {/* Choix du mode (4 déc. 2026) : local par défaut (le fichier
                ne part pas sur un serveur), ou service Groq (le fichier
                audio est envoyé au service ; repli automatique sur le
                local si le service ne répond pas). Aucune promesse de
                qualité chiffrée : le modèle du service est simplement
                plus gros que celui du navigateur. */}
            <div className="mt-3 space-y-2" role="radiogroup" aria-label="Mode de transcription">
              <label className={`flex cursor-pointer items-start gap-3 rounded-[14px] border p-3 text-sm ${transcriptionMode === "local" ? "border-accent bg-surface2" : "border-border bg-surface2"}`}>
                <input type="radio" name="transcription-mode" className="mt-1 shrink-0" checked={transcriptionMode === "local"} onChange={() => setTranscriptionMode("local")} />
                <span>
                  <span className="block font-bold">Gratuit (sur ton appareil)</span>
                  <span className="block text-dim">Ton fichier ne part pas sur un serveur : tout se fait dans ton navigateur.</span>
                </span>
              </label>
              <label className={`flex cursor-pointer items-start gap-3 rounded-[14px] border p-3 text-sm ${transcriptionMode === "server" ? "border-accent bg-surface2" : "border-border bg-surface2"}`}>
                <input type="radio" name="transcription-mode" className="mt-1 shrink-0" checked={transcriptionMode === "server"} onChange={() => setTranscriptionMode("server")} />
                <span>
                  <span className="block font-bold">Qualité renforcée (envoi au service)</span>
                  <span className="block text-dim">Ton fichier audio est envoyé au service de transcription (Groq, modèle Whisper large-v3, plus gros que celui du navigateur). Si le service ne répond pas, on repasse automatiquement sur ton appareil, sans rien bloquer.</span>
                </span>
              </label>
            </div>
            <div className="mt-4">
          {transcriptionMode === "local" && (
          <p className="text-sm">
            Qualité :{" "}
            <select className="rounded-lg border border-border bg-surface2 px-2 py-1 text-sm" value={model} onChange={(e) => setModel(e.target.value as any)}>
              <option value="tiny">Rapide</option>
              <option value="base">Précis (recommandé)</option>
            </select>
          </p>
          )}
          {transcriptionMode === "server" && (
          <p className="text-sm text-dim">Les vidéos longues sont envoyées par morceaux de 2 minutes environ. Si le service ne répond pas, on repasse sur ton appareil.</p>
          )}
          <p className="mt-1 text-xs text-dim">
            Plus de 30 minutes : très long. Plus de 60 minutes : découpe ta vidéo d&apos;abord.
          </p>
          <button onClick={transcribe} disabled={busy || !file} className="mt-3 w-full rounded-full bg-accent px-4 py-2.5 text-sm font-bold text-accentText disabled:opacity-50">
            Transcrire ma vidéo
          </button>
          <button onClick={previewPlan} className="mt-2 w-full text-center text-sm font-semibold text-dim underline">
            Aperçu des clips sans transcription
          </button>
          {/* Le collage de texte est secondaire : il est replié par
              défaut, pour ne pas alourdir la carte. */}
          <details className="mt-4 rounded-[14px] border border-border bg-surface2 p-4">
            <summary className="cursor-pointer text-sm font-semibold">Ou colle ton texte</summary>
            <textarea className="mt-3 w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm" rows={3} value={pasteText} onChange={(e) => setPasteText(e.target.value)} placeholder="Colle ici le texte de ta vidéo…" />
            <button onClick={usePastedText} className="mt-2 rounded-full border border-border px-4 py-2 text-sm font-semibold">Utiliser ce texte</button>
          </details>
          {transcriptText && <p className="mt-3 text-sm text-dim">Transcription : {transcriptText.slice(0, 300)}{transcriptText.length > 300 ? "…" : ""}</p>}
            </div>
          </section>

          <section aria-label="Réglages des clips" className="rounded-[18px] border border-border bg-surface p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold">
              <span className="text-accent">3</span> · Tes clips
            </h2>
            <p className="mt-1 text-sm text-dim">Combien de clips, et quelle durée.</p>
            <div className="mt-4">
          <p className="mt-2 text-sm">Nombre de clips voulus :</p>
          <div className="mt-1 flex flex-wrap gap-2">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
              <button key={n} onClick={() => setClipCount(n)} aria-label={`${n} clips`} className={`h-9 w-9 rounded-full border border-border font-bold ${clipCount === n ? "bg-accent text-accentText border-accent" : "bg-surface2"}`}>
                {n}
              </button>
            ))}
          </div>
          <p className="mt-4 text-sm">Durée des clips :</p>
          <div className="mt-1 flex flex-wrap gap-2">
            {DURATIONS.map((d) => (
              <button key={d.id} onClick={() => setClipDuration(d.id)} className={`rounded-full border border-border px-3 py-1.5 text-sm font-semibold ${clipDuration === d.id ? "bg-accent text-accentText border-accent" : "bg-surface2"}`}>
                {d.label}
              </button>
            ))}
          </div>
          <div className="mt-4 rounded-lg bg-surface2 p-4 text-sm">
            <p><strong>Récapitulatif avant lancement</strong></p>
            <p>Clips demandés : {clipCount} — Durée : {DURATIONS.find((d) => d.id === clipDuration)?.label}</p>
            <p>Durée de la vidéo : {formatSeconds(duration)} — Coût : {cost} crédits (33 crédits = 1 minute)</p>
            {duration > 0 && clipCount > maxClipsFor(duration) && (
              <p className="mt-1 font-semibold text-coral">
                Trop de clips pour une vidéo de {formatSeconds(duration)} : maximum {maxClipsFor(duration)} clips. Choisis-en moins.
              </p>
            )}
            {genSummary && genSummary.duration === duration && genSummary.clipCount === clipCount && genSummary.clipDuration === clipDuration ? (
              genSummary.cost === 0 ? (
                <p>Solde actuel : {genSummary.balanceBefore} crédits (aucun crédit débité — ce projet existait déjà)</p>
              ) : (
                <p>Solde actuel : {Math.max(0, genSummary.balanceBefore - genSummary.cost)} crédits (déjà débité)</p>
              )
            ) : (
              <p>Solde après : {Math.max(0, me.totalCredits - cost)} crédits</p>
            )}
          </div>
          <button onClick={generate} disabled={busy || !duration} className="mt-4 w-full rounded-full bg-accent px-6 py-3 font-bold text-accentText disabled:opacity-50">
            {busy ? "Génération…" : `Générer ${clipCount} clip${clipCount > 1 ? "s" : ""} — ${cost} crédits`}
          </button>
          <p className="mt-2 text-xs text-dim">
            Score de viralité : indicatif. Les clips suivent les paroles transcrites quand elles sont disponibles.
          </p>
            </div>
          </section>
        </aside>

        <div className="min-w-0 space-y-6">

      {clips.length > 0 ? (
        <section aria-label="Aperçu et export" className="rounded-[18px] border border-border bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-bold">
              <span className="text-accent">4</span> · Aperçu et export
            </h2>
            <span className="text-sm text-dim">{clips.length} clip{clips.length > 1 ? "s" : ""} — touche un clip pour le voir</span>
          </div>
          <div className="mt-5 grid items-start gap-6 md:grid-cols-[240px_minmax(0,1fr)]">
            <div className="order-2 space-y-2 lg:max-h-[620px] lg:overflow-y-auto lg:pr-1">
              {clips.map((c, i) => (
                <button key={i} onClick={() => setSelected(i)} className={`block w-full rounded-[14px] border p-4 text-left ${selected === i ? "border-accent bg-surface ring-2 ring-accent" : "border-border bg-surface"}`}>
                  <p className="font-display font-bold">{c.title}</p>
                  <p className="text-sm text-dim">
                    {Number.isFinite(c.start) && Number.isFinite(c.end)
                      ? `${formatSeconds(c.start)} → ${formatSeconds(c.end)}`
                      : "Plage indisponible — régénère les clips."}
                  </p>
                  <span className="mt-2 inline-flex rounded-full bg-coral px-2.5 py-1 text-xs font-bold text-white">★ {c.score}/100</span>
                </button>
              ))}
            </div>
            {current && (
              <div className="order-1 rounded-[14px] border border-border bg-surface2 p-4 lg:sticky lg:top-6">
                <div className="mx-auto aspect-[9/16] max-w-[240px] overflow-hidden rounded bg-black">
                  {fileUrl ? (
                    <video src={fileUrl} controls className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center p-4 text-center text-sm text-white">
                      Aperçu 9:16 — importe un fichier vidéo pour voir et exporter le clip.
                    </div>
                  )}
                </div>
                <label className="mt-4 block text-sm font-semibold">
                  Sous-titre (modifiable)
                  <textarea className="mt-1 w-full rounded-lg border border-border bg-surface2 px-3 py-2.5 text-sm" rows={3} value={current.caption || current.title} onChange={(e) => updateCaption(selected, e.target.value)} />
                </label>
                <button onClick={() => exportClip(selected)} disabled={exporting || !fileUrl} className="mt-3 w-full rounded-full bg-text px-4 py-2.5 font-bold text-bg disabled:opacity-40">
                  {exporting ? "Export…" : "Exporter ce clip"}
                </button>
                <p className="mt-2 text-xs text-dim">
                  Tu reçois un clip vertical, entier, avec le son et les sous-titres. Pour une vidéo YouTube, les sous-titres suivent ceux de YouTube, phrase par phrase
                  {me?.plan === "free" ? ", avec filigrane « Klipiz » (compte gratuit — passe à un plan payant pour l'enlever)" : ", sans filigrane"}.
                </p>
                {!fileUrl && <p className="mt-2 text-xs text-dim">Pour exporter ce clip, importe le fichier vidéo.</p>}
              </div>
            )}
          </div>
        </section>
      ) : (
        <section aria-label="Aperçu et export" className="rounded-[18px] border border-dashed border-border bg-surface p-6 sm:p-8">
          <h2 className="font-display text-lg font-bold">
            <span className="text-accent">4</span> · Aperçu et export
          </h2>
          <div className="mx-auto mt-6 aspect-[9/16] max-w-[240px] rounded-[14px] border border-dashed border-border bg-surface2" aria-hidden="true" />
          <p className="mt-6 text-center text-sm text-dim">Tes clips apparaîtront ici, en format vertical 9:16, prêts à exporter.</p>
          <ol className="mx-auto mt-6 max-w-md space-y-3 text-sm">
            {[
              ["1", "Importe ta vidéo", "Un fichier depuis ton téléphone ou ton ordinateur, ou une URL YouTube."],
              ["2", "Transcris-la", "Gratuit : tes paroles servent à trouver les meilleurs moments."],
              ["3", "Choisis tes clips", "De 1 à 10 clips, de moins de 30 secondes à 90 secondes."],
              ["4", "Exporte", "Un clip vertical, avec le son et les sous-titres, prêt à publier."],
            ].map(([n, title, text]) => (
              <li key={n} className="flex items-start gap-3 rounded-[14px] border border-border bg-surface2 p-4">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-extrabold text-accentText">{n}</span>
                <span>
                  <strong>{title}</strong>
                  <span className="block text-dim">{text}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="mx-auto mt-6 max-w-md rounded-[14px] border border-border bg-surface2 p-4 text-center text-sm text-dim">
            Astuce : pour une vidéo YouTube, colle son URL dans l&apos;onglet « URL YouTube » — ou télécharge-la depuis YouTube Studio et importe-la ici.
          </p>
        </section>
      )}

      {projects.length > 0 && (
        <section aria-label="Mes clips" className="rounded-[18px] border border-border bg-surface p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold">Mes clips</h2>
          <p className="mt-1 text-xs text-dim">Touche un projet pour le rouvrir dans le studio. Conservés 7 jours dans ton compte, puis supprimés automatiquement : exporte tes clips avant ce délai.</p>
          <ul className="mt-4 space-y-2">
            {projects.map((p) => (
              <li key={p.id}>
                <button
                  onClick={() => openProject(p)}
                  className={`block w-full rounded-[14px] border p-4 text-left text-sm transition hover:border-accent ${
                    openedProjectId === p.id ? "border-accent bg-surface ring-2 ring-accent" : "border-border bg-surface2"
                  }`}
                >
                  <span className="flex flex-wrap items-baseline justify-between gap-2">
                    <strong>{cleanTitle(p.title)}</strong>
                    <span className="text-xs font-semibold text-accent">
                      {openedProjectId === p.id ? "Ouvert" : "Rouvrir →"}
                    </span>
                  </span>
                  <span className="mt-1 block text-dim">{formatSeconds(p.durationSeconds)} — {p.clips.length} clips</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
        </div>
      </div>
    </div>
  );
}

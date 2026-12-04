// Transcription gratuite dans le navigateur, avec Whisper (Transformers.js).
// Aucune API payante, aucune clé, aucun envoi sur un serveur :
// le fichier est décodé et transcrit localement.
// Modèle téléchargé une fois (~40 Mo Tiny, ~75 Mo Base) puis mis en cache
// par le navigateur. Si l'appareil est lent, on propose Tiny.

export type TranscribedWord = { text: string; start: number; end: number };
export type TranscriptionResult = {
  text: string;
  words: TranscribedWord[];
  model: "tiny" | "base";
};

let pipelinePromise: Promise<any> | null = null;
let loadedModel: "tiny" | "base" | null = null;

async function getPipeline(model: "tiny" | "base") {
  if (pipelinePromise && loadedModel === model) return pipelinePromise;
  // Import dynamique : le bundle serveur ne doit jamais charger ONNX.
  const { pipeline, env } = await import("@xenova/transformers");
  // @ts-ignore — l'option est documentée par Transformers.js
  env.allowLocalModels = false;
  const modelId = model === "base" ? "Xenova/whisper-base" : "Xenova/whisper-tiny";
  // CORRIGÉ : on ne marque le modèle comme chargé qu'après succès.
  // Avant, un échec de téléchargement laissait une promesse rejetée en
  // cache : toutes les tentatives suivantes échouaient sans réessayer.
  const promise = pipeline("automatic-speech-recognition", modelId);
  pipelinePromise = promise;
  loadedModel = model;
  try {
    await promise;
  } catch (e) {
    pipelinePromise = null;
    loadedModel = null;
    throw e;
  }
  return promise;
}

/** Décoder un fichier audio/vidéo en PCM 16 kHz, dans le navigateur. */
export async function decodeTo16k(file: File, onProgress?: (p: number) => void): Promise<Float32Array> {
  const ctx = new AudioContext();
  try {
    const buf = await file.arrayBuffer();
    onProgress?.(0.2);
    const audio = await ctx.decodeAudioData(buf);
    // CORRIGÉ : certains fichiers donnent une durée infinie ou NaN
    // (métadonnées cassées) : on refuse avec un message clair au lieu
    // de planter OfflineAudioContext.
    if (!Number.isFinite(audio.duration) || audio.duration <= 0 || audio.duration > 6 * 60 * 60) {
      throw new Error("Impossible de lire la durée de ce fichier vidéo/audio. Essaie un autre format (mp4, webm).");
    }
    onProgress?.(0.5);
    // Rééchantillonner à 16 kHz (Whisper attend 16 kHz).
    const offline = new OfflineAudioContext(1, Math.ceil((audio.duration * 16000) / 1), 16000);
    const src = offline.createBufferSource();
    src.buffer = audio;
    src.connect(offline.destination);
    src.start(0);
    const rendered = await offline.startRendering();
    onProgress?.(0.8);
    return rendered.getChannelData(0);
  } finally {
    await ctx.close().catch(() => undefined);
  }
}

// Nettoyage typographique français (2 déc. 2026).
// Whisper renvoie souvent l'apostrophe comme un mot séparé ou avec un
// espace devant : « c 'est », « d 'une », « aujourd 'hui », « qu 'il y ».
// Ces espaces cassent la lecture et les sous-titres mot à mot. On les
// retire ici, une fois pour toutes : ce nettoyage s'applique au texte
// affiché, aux mots horodatés et aux sous-titres exportés.
// On ne corrige QUE la typographie : les erreurs de mots du modèle
// (« je la prouve » au lieu de « je l'approuve ») ne sont pas touchées.
export function cleanFrenchText(text: string): string {
  return String(text ?? "")
    .replace(/\s+([’'])/g, "$1") // espace AVANT l'apostrophe : « c 'est » → « c'est »
    .replace(/([’'])\s+/g, "$1") // espace APRÈS l'apostrophe : « l' une » → « l'une »
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Nettoie une liste de mots horodatés : recolle les morceaux d'élision
 * que Whisper a séparés (« c » + « 'est » → « c'est », « c' » + « est »
 * → « c'est », « aujourd » + « 'hui » → « aujourd'hui »). Le mot
 * recollé garde le début du premier morceau et la fin du dernier, pour
 * que les sous-titres mot à mot restent synchronisés.
 */
export function cleanFrenchWords(words: TranscribedWord[]): TranscribedWord[] {
  const out: TranscribedWord[] = [];
  for (const raw of words) {
    const text = cleanFrenchText(raw.text);
    if (!text) continue;
    const prev = out[out.length - 1];
    // Le morceau commence par une apostrophe (« 'est », « 'hui ») :
    // il appartient au mot précédent (« c », « aujourd »).
    if (prev && /^['’]/.test(text)) {
      prev.text = cleanFrenchText(prev.text + text);
      prev.end = raw.end;
      continue;
    }
    // Le mot précédent se termine par une apostrophe (« c' », « d' ») :
    // le morceau courant lui appartient (« est » → « c'est »).
    if (prev && /['’]$/.test(prev.text)) {
      prev.text = cleanFrenchText(prev.text + text);
      prev.end = raw.end;
      continue;
    }
    // Un mot qui n'est qu'une apostrophe seule : il appartient au mot
    // précédent, ou au suivant s'il n'y a rien avant.
    if (/^['’]$/.test(text)) {
      if (prev) {
        prev.text = cleanFrenchText(prev.text + text);
        prev.end = raw.end;
      } else {
        out.push({ text, start: raw.start, end: raw.end });
      }
      continue;
    }
    out.push({ text, start: raw.start, end: raw.end });
  }
  return out;
}

export function estimateSeconds(
  audioSeconds: number,
  model: "tiny" | "base",
  isSlowDevice?: boolean,
): number {
  // Estimation honnête, à afficher avant de lancer : Whisper Tiny tourne
  // environ 2 à 4 fois plus vite que le temps réel sur un ordinateur
  // récent, plus lentement sur un téléphone. On affiche une fourchette.
  const factor = model === "tiny" ? (isSlowDevice ? 1.2 : 0.4) : isSlowDevice ? 2.5 : 0.9;
  return Math.max(10, Math.round(audioSeconds * factor));
}

export async function transcribeFile(
  file: File,
  model: "tiny" | "base",
  onProgress?: (step: string, progress: number) => void,
): Promise<TranscriptionResult> {
  onProgress?.("Préparation de la transcription (une seule fois)…", 0.05);
  const pipe = await getPipeline(model);
  onProgress?.("Préparation de l'audio…", 0.15);
  const audio = await decodeTo16k(file, (p) => onProgress?.("Préparation de l'audio…", p * 0.3));
  onProgress?.("Transcription en français…", 0.4);
  const out = await pipe(audio, {
    language: "french",
    task: "transcribe",
    return_timestamps: "word",
    chunk_length_s: 30,
    stride_length_s: 5,
  });
  const chunks: any[] = out?.chunks ?? [];
  const words: TranscribedWord[] = cleanFrenchWords(
    chunks
      .filter((c) => c?.text && typeof c?.timestamp?.[0] === "number")
      .map((c) => ({
        text: String(c.text).trim(),
        start: Number(c.timestamp[0]),
        end: Number(c.timestamp[1] ?? c.timestamp[0] + 0.4),
      }))
      .filter((w) => w.text.length > 0),
  );
  const text = cleanFrenchText(words.map((w) => w.text).join(" "));
  // CORRIGÉ : une transcription vide (silence, musique sans parole)
  // n'est pas un succès : on le dit au lieu d'afficher « Terminé » puis
  // de découper par tranches régulières sans prévenir.
  if (words.length === 0) {
    throw new Error("Aucune parole détectée dans cette vidéo. Vérifie que la vidéo contient bien des voix en français, ou colle ton texte en secours.");
  }
  onProgress?.("Terminé.", 1);
  return { text, words, model };
}

// Transcription serveur (4 déc. 2026) : Vercel refuse les corps de
// requête de plus de 4,5 Mo (mesuré : 413 FUNCTION_PAYLOAD_TOO_LARGE
// sur une vidéo de 12 Mo envoyée telle quelle à /api/transcribe —
// c'est pour ça que le mode serveur retombait toujours sur le local).
// On n'envoie donc jamais la vidéo : on décode l'audio en PCM 16 kHz
// (decodeTo16k ci-dessus), on le découpe en morceaux et on encode
// chaque morceau en WAV 16 bits mono 16 kHz, un format que Groq
// accepte. Un morceau de 110 s pèse ~3,5 Mo, sous le plafond Vercel
// avec la marge pour l'en-tête multipart.
export const SERVER_CHUNK_SECONDS = 110;

/** Encoder un PCM 16 kHz (Float32, -1..1) en WAV 16 bits mono 16 kHz. */
export function encodeWav16k(pcm: Float32Array): Blob {
  const numSamples = pcm.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);
  const writeString = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeString(0, "RIFF");
  view.setUint32(4, 36 + numSamples * 2, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, 16000, true);
  view.setUint32(28, 16000 * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, numSamples * 2, true);
  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, pcm[i]));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buffer], { type: "audio/wav" });
}

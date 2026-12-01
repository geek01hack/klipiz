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
  onProgress?.("Téléchargement du modèle Whisper (une seule fois, puis en cache)…", 0.05);
  const pipe = await getPipeline(model);
  onProgress?.("Décodage de l'audio dans ton navigateur…", 0.15);
  const audio = await decodeTo16k(file, (p) => onProgress?.("Décodage de l'audio…", p * 0.3));
  onProgress?.("Transcription en français, dans ton navigateur…", 0.4);
  const out = await pipe(audio, {
    language: "french",
    task: "transcribe",
    return_timestamps: "word",
    chunk_length_s: 30,
    stride_length_s: 5,
  });
  const chunks: any[] = out?.chunks ?? [];
  const words: TranscribedWord[] = chunks
    .filter((c) => c?.text && typeof c?.timestamp?.[0] === "number")
    .map((c) => ({
      text: String(c.text).trim(),
      start: Number(c.timestamp[0]),
      end: Number(c.timestamp[1] ?? c.timestamp[0] + 0.4),
    }))
    .filter((w) => w.text.length > 0);
  const text = words.map((w) => w.text).join(" ");
  // CORRIGÉ : une transcription vide (silence, musique sans parole)
  // n'est pas un succès : on le dit au lieu d'afficher « Terminé » puis
  // de découper par tranches régulières sans prévenir.
  if (words.length === 0) {
    throw new Error("Aucune parole détectée dans cette vidéo. Vérifie que la vidéo contient bien des voix en français, ou colle ton texte en secours.");
  }
  onProgress?.("Terminé.", 1);
  return { text, words, model };
}

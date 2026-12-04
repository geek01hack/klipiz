// Transcription serveur via Groq (Whisper large-v3), en repli du mode
// local (Whisper Base dans le navigateur).
//
// Choix vérifié le 4 déc. 2026 (docs officielles Groq,
// console.groq.com/docs/rate-limits et /docs/speech-to-text) :
// - plan gratuit, sans carte bancaire (la carte n'est demandée que pour
//   passer au plan Developer payant) ;
// - whisper-large-v3 et whisper-large-v3-turbo : 20 requêtes/minute,
//   2 000 requêtes/jour, 7 200 secondes audio/heure, 28 800/jour
//   (soit 2 h d'audio par heure, 8 h par jour), par organisation ;
// - fichier de 25 Mo maximum sur le plan gratuit Groq — mais Vercel
//   refuse les corps de plus de 4,5 Mo, donc le Studio envoie l'audio
//   en morceaux WAV de ~3,5 Mo (voir GROQ_MAX_FILE_BYTES ci-dessous) ;
// - endpoint OpenAI-compatible : POST
//   https://api.groq.com/openai/v1/audio/transcriptions, avec
//   response_format=verbose_json et timestamp_granularities[]=word pour
//   obtenir les mots horodatés.
// On utilise whisper-large-v3 (pas turbo) : Groq le recommande quand la
// précision compte, et ses propres chiffres donnent un taux d'erreur de
// 10,3 % contre 12 % pour turbo. On ne promet rien de plus : la qualité
// réelle dépend de l'audio.
// Attention : Groq a annoncé une baisse des limites gratuites à partir
// du 14 déc. 2026 (10 req/min, 100 req/jour, 1 800 s audio/heure,
// 7 200 s/jour, d'après un e-mail Groq du 1er déc. 2026 relayé par des
// sources secondaires — à re-vérifier dans la console Groq à cette
// date). Le repli automatique sur le mode local couvre ce cas : si le
// quota est atteint, la transcription se fait sur l'appareil.
//
// Aucune clé ici : elle est lue dans GROQ_API_KEY côté route, jamais
// dans le code. Aucune dépendance npm ajoutée : simple fetch.

import { cleanFrenchText, cleanFrenchWords, type TranscribedWord } from "./transcription";

export const GROQ_TRANSCRIBE_URL = "https://api.groq.com/openai/v1/audio/transcriptions";
export const GROQ_MODEL = "whisper-large-v3";
// Plafond réel par appel (4 déc. 2026) : Vercel refuse les corps de
// plus de 4,5 Mo (413 FUNCTION_PAYLOAD_TOO_LARGE mesuré sur une vidéo
// de 12 Mo) — bien avant le plafond Groq de 25 Mo. Le Studio n'envoie
// donc jamais la vidéo : il envoie l'audio en WAV 16 kHz, découpé en
// morceaux de ~110 s (~3,5 Mo chacun). Un appel au-delà de 4 Mo
// renvoie 413 : le Studio repasse alors sur le mode local.
export const GROQ_MAX_FILE_BYTES = 4 * 1024 * 1024;
// Groq transcrit environ 200 fois plus vite que le temps réel : 55 s
// suffisent largement, et ça reste sous la durée max de la route (60 s).
export const GROQ_TIMEOUT_MS = 55_000;

export type ServerTranscriptionResult = {
  text: string;
  words: TranscribedWord[];
  model: "whisper-large-v3";
};

export class GroqTranscriptionError extends Error {
  code: "unavailable" | "rate_limited" | "no_speech";
  status: number;
  constructor(code: GroqTranscriptionError["code"], status: number, message: string) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

/**
 * Envoie un fichier audio/vidéo à Groq et renvoie les mots horodatés
 * AU MÊME FORMAT que la transcription locale ({ text, start, end }),
 * avec le même nettoyage typographique français, pour que le Studio et
 * clipPlan.ts les consomment sans changement.
 * Ne jette que des GroqTranscriptionError : "unavailable" (réseau,
 * délai, erreur Groq), "rate_limited" (429 : quota gratuit atteint),
 * "no_speech" (aucune parole détectée).
 */
export async function transcribeWithGroq(
  file: Blob,
  filename: string,
  apiKey: string,
): Promise<ServerTranscriptionResult> {
  const form = new FormData();
  form.append("file", file, filename || "audio.webm");
  form.append("model", GROQ_MODEL);
  form.append("language", "fr");
  form.append("response_format", "verbose_json");
  form.append("timestamp_granularities[]", "word");
  form.append("temperature", "0");

  let res: Response;
  try {
    res = await fetch(GROQ_TRANSCRIBE_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
      signal: AbortSignal.timeout(GROQ_TIMEOUT_MS),
    });
  } catch (e: any) {
    throw new GroqTranscriptionError(
      "unavailable",
      502,
      e?.name === "TimeoutError"
        ? "Le service de transcription n'a pas répondu à temps."
        : "Le service de transcription est injoignable.",
    );
  }
  if (res.status === 429) {
    throw new GroqTranscriptionError("rate_limited", 429, "Quota gratuit du service atteint.");
  }
  if (!res.ok) {
    throw new GroqTranscriptionError("unavailable", 502, `Le service de transcription a répondu ${res.status}.`);
  }
  const data: any = await res.json().catch(() => null);
  const rawWords: any[] = Array.isArray(data?.words) ? data.words : [];
  const words = cleanFrenchWords(
    rawWords
      .filter((w) => w?.word && Number.isFinite(Number(w.start)) && Number.isFinite(Number(w.end)))
      .map((w) => ({
        text: String(w.word).trim(),
        start: Number(w.start),
        end: Number(w.end),
      }))
      .filter((w) => w.text.length > 0 && w.end > w.start),
  );
  if (words.length === 0) {
    throw new GroqTranscriptionError("no_speech", 422, "Aucune parole détectée dans cette vidéo.");
  }
  return {
    text: cleanFrenchText(words.map((w) => w.text).join(" ")),
    words,
    model: "whisper-large-v3",
  };
}

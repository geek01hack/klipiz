import { NextResponse } from "next/server";
import { getCurrentUser } from "../../../lib/auth";
import {
  GROQ_MAX_FILE_BYTES,
  GroqTranscriptionError,
  transcribeWithGroq,
} from "../../../lib/serverTranscription";

// Transcription serveur (Groq, Whisper large-v3) — POST multipart/form-data
// avec un champ « file » (le fichier vidéo/audio importé dans le Studio).
// Renvoie { text, words: [{ text, start, end }], model } au même format
// que la transcription locale, pour que le Studio et clipPlan.ts les
// consomment sans changement.
//
// Sécurité et honnêteté :
// - compte connecté requis (401 sinon), comme /api/youtube/analyze ;
// - limite simple : 30 transcriptions serveur par compte et par heure
//   (compteur en mémoire — le quota gratuit Groq est partagé par toute
//   l'organisation, on ne le laisse pas épuiser par un seul compte) ;
// - sans clé GROQ_API_KEY : 503 { error: "transcription_api_unavailable" },
//   pour que le Studio bascule sur le mode local sans erreur visible ;
// - fichier de 4 Mo maximum (plafond Vercel, pas Groq : voir
//   GROQ_MAX_FILE_BYTES) : 413 sinon, le Studio bascule aussi sur le
//   local ;
// - quota Groq atteint (429) ou service indisponible : 503, même repli.
// La clé n'est jamais dans le code : GROQ_API_KEY dans Vercel.
// Durée max 60 s (plafond du plan Hobby Vercel) : le délai interne est de 55 s.
export const maxDuration = 60;

const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
// 30 appels/heure/compte (au lieu de 10) : le Studio découpe l'audio
// en morceaux de ~110 s, donc une vidéo de 10 minutes = 6 appels.
// 30 appels ≈ 55 minutes d'audio par heure et par compte, sous le
// quota gratuit Groq (7 200 s audio/heure pour toute l'organisation).
const RATE_LIMIT_MAX = 30;
const transcribeHits = new Map<string, number[]>();

function rateLimited(userId: string): boolean {
  const now = Date.now();
  const hits = (transcribeHits.get(userId) ?? []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (hits.length >= RATE_LIMIT_MAX) {
    transcribeHits.set(userId, hits);
    return true;
  }
  hits.push(now);
  transcribeHits.set(userId, hits);
  return false;
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Connecte-toi d'abord pour transcrire." }, { status: 401 });
  }
  if (rateLimited(user.id)) {
    // Le Studio bascule sur le mode local dans ce cas aussi : la
    // transcription reste possible, sur l'appareil.
    return NextResponse.json({ error: "transcription_rate_limited" }, { status: 429 });
  }
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "transcription_api_unavailable" }, { status: 503 });
  }
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "missing_file" }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof Blob) || file.size === 0) {
    return NextResponse.json({ error: "missing_file" }, { status: 400 });
  }
  if (file.size > GROQ_MAX_FILE_BYTES) {
    return NextResponse.json({ error: "file_too_large" }, { status: 413 });
  }
  try {
    const result = await transcribeWithGroq(
      file,
      (file as File).name || "audio.webm",
      apiKey,
    );
    return NextResponse.json(result);
  } catch (e) {
    if (e instanceof GroqTranscriptionError) {
      if (e.code === "no_speech") {
        return NextResponse.json({ error: "no_speech" }, { status: 422 });
      }
      // Journal côté serveur uniquement (statut Groq, jamais la clé) :
      // sans ça, un échec du service est invisible — c'est ce qui a
      // masqué la panne du mode serveur le 4 déc. 2026.
      console.error(`[transcribe] Groq ${e.code} (HTTP ${e.status})`);
      // Quota atteint ou service indisponible : le Studio repasse en local.
      return NextResponse.json({ error: "transcription_api_unavailable" }, { status: 503 });
    }
    console.error(e);
    return NextResponse.json({ error: "transcription_api_unavailable" }, { status: 503 });
  }
}

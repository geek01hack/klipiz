import { NextResponse } from "next/server";
import { extractVideoId } from "../../../../lib/youtube";
import { getCurrentUser } from "../../../../lib/auth";

// CORRIGÉ (2 déc. 2026) : la route était ouverte à tout le monde, sans
// limite : n'importe qui pouvait l'appeler en boucle et épuiser le
// service gratuit d'analyse. Maintenant, compte connecté requis (401
// sinon) + limite simple : 10 analyses par compte et par heure
// (compteur en mémoire, suffisant pour un usage normal — un utilisateur
// analyse rarement plus de 10 vidéos par heure).
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const RATE_LIMIT_MAX = 10;
const analyzeHits = new Map<string, number[]>();

function rateLimited(userId: string): boolean {
  const now = Date.now();
  const hits = (analyzeHits.get(userId) ?? []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (hits.length >= RATE_LIMIT_MAX) {
    analyzeHits.set(userId, hits);
    return true;
  }
  hits.push(now);
  analyzeHits.set(userId, hits);
  return false;
}

// Route serveur : elle appelle l'API gratuite de transcript à la place
// du navigateur (l'appel direct depuis le navigateur échoue dans
// certains contextes). API gratuite, sans clé : youtubegpt.ai
// GET /api/transcript?v=ID&format=json&lang=fr
// Elle lit les sous-titres déjà présents : elle ne transcrit pas l'audio.
// Sans sous-titres, elle renvoie une erreur honnête, rien n'est inventé.
//
// CORRIGÉ (1er déc.) : l'analyse marchait par intermittence (2 vidéos OK,
// puis 2 échecs « L'analyse YouTube n'a pas répondu »). Le service
// gratuit répond parfois lentement ou pas du tout : on relance UNE fois
// après 3 s sur échec réseau / 5xx / délai dépassé, et on distingue les
// cas dans le message : service indisponible (5xx / délai) ≠ vidéo sans
// sous-titres (404, pas de relance, rien n'est inventé). Le fournisseur
// reste youtubegpt.ai, sans changement.

const ANALYZE_TIMEOUT_MS = 30000;
const RETRY_DELAY_MS = 3000;

type FetchOutcome =
  | { kind: "ok"; data: any }
  | { kind: "no-captions" }
  | { kind: "unavailable"; reason: "timeout" | "http" | "network"; status?: number };

async function fetchTranscript(apiUrl: string): Promise<FetchOutcome> {
  let lastOutcome: FetchOutcome = { kind: "unavailable", reason: "network" };
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(apiUrl, { signal: AbortSignal.timeout(ANALYZE_TIMEOUT_MS) });
      if (res.status === 404) return { kind: "no-captions" };
      if (res.ok) return { kind: "ok", data: await res.json() };
      lastOutcome = { kind: "unavailable", reason: "http", status: res.status };
    } catch (e: any) {
      // AbortSignal.timeout() lève une erreur nommée « TimeoutError ».
      lastOutcome = {
        kind: "unavailable",
        reason: e?.name === "TimeoutError" ? "timeout" : "network",
      };
    }
    if (attempt === 0) await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
  }
  return lastOutcome;
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Connecte-toi d'abord pour analyser une vidéo YouTube." }, { status: 401 });
  }
  if (rateLimited(user.id)) {
    return NextResponse.json(
      { error: "Trop d'analyses YouTube : limite de 10 par heure atteinte. Réessaie dans une heure." },
      { status: 429 },
    );
  }
  try {
    const { url } = await req.json();
    const videoId = extractVideoId(String(url || ""));
    if (!videoId) {
      return NextResponse.json({ error: "URL YouTube invalide : collez un lien watch, youtu.be ou Shorts." }, { status: 400 });
    }
    const apiUrl = `https://youtubegpt.ai/api/transcript?v=${videoId}&format=json&lang=fr`;
    const outcome = await fetchTranscript(apiUrl);
    if (outcome.kind === "no-captions") {
      return NextResponse.json(
        { error: "Cette vidéo n'a pas de sous-titres YouTube. Klipiz ne peut pas inventer de transcription : télécharge ta propre vidéo depuis YouTube Studio, puis importe-la pour une transcription Whisper gratuite dans ton navigateur." },
        { status: 404 },
      );
    }
    if (outcome.kind === "unavailable") {
      if (outcome.reason === "timeout") {
        return NextResponse.json(
          { error: "Le service d'analyse YouTube ne répond pas (délai dépassé, 2 tentatives). Réessaie dans quelques minutes." },
          { status: 504 },
        );
      }
      if (outcome.reason === "http") {
        return NextResponse.json(
          { error: `Le service d'analyse YouTube est indisponible pour le moment (erreur ${outcome.status ?? "?"}, 2 tentatives). Réessaie dans quelques minutes.` },
          { status: 502 },
        );
      }
      return NextResponse.json(
        { error: "L'analyse YouTube n'a pas pu joindre le service d'analyse (réseau, 2 tentatives). Vérifie ta connexion et réessaie." },
        { status: 502 },
      );
    }
    const data: any = outcome.data;
    const segments = Array.isArray(data?.segments) ? data.segments : data?.transcript ?? [];
    const clean = (Array.isArray(segments) ? segments : [])
      .filter((s: any) => s?.text)
      .map((s: any) => ({
        text: String(s.text),
        start: Number(s.start ?? s.offset ?? 0) / 1000,
        dur: Number(s.dur ?? s.duration ?? 0) / 1000,
      }));
    if (clean.length === 0) {
      return NextResponse.json(
        { error: "Cette vidéo n'a pas de sous-titres utilisables. Rien n'a été inventé." },
        { status: 404 },
      );
    }
    return NextResponse.json({
      videoId,
      title: String(data?.video?.title ?? data?.title ?? "Vidéo YouTube"),
      author: String(data?.video?.author ?? data?.author ?? ""),
      durationSeconds: Number(data?.video?.durationSeconds ?? data?.durationSeconds ?? data?.duration ?? 0),
      hasCaptions: true,
      segments: clean,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "L'analyse YouTube a échoué (réseau ou délai). Réessaie." }, { status: 500 });
  }
}

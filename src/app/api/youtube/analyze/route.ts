import { NextResponse } from "next/server";
import { extractVideoId } from "../../../../lib/youtube";

// Route serveur : elle appelle l'API gratuite de transcript à la place
// du navigateur (l'appel direct depuis le navigateur échoue dans
// certains contextes). API gratuite, sans clé : youtubegpt.ai
// GET /api/transcript?v=ID&format=json&lang=fr
// Elle lit les sous-titres déjà présents : elle ne transcrit pas l'audio.
// Sans sous-titres, elle renvoie une erreur honnête, rien n'est inventé.
export async function POST(req: Request) {
  try {
    const { url } = await req.json();
    const videoId = extractVideoId(String(url || ""));
    if (!videoId) {
      return NextResponse.json({ error: "URL YouTube invalide : collez un lien watch, youtu.be ou Shorts." }, { status: 400 });
    }
    const apiUrl = `https://youtubegpt.ai/api/transcript?v=${videoId}&format=json&lang=fr`;
    const res = await fetch(apiUrl, { signal: AbortSignal.timeout(30000) });
    if (res.status === 404) {
      return NextResponse.json(
        { error: "Cette vidéo n'a pas de sous-titres YouTube. Klipiz ne peut pas inventer de transcription : télécharge ta propre vidéo depuis YouTube Studio, puis importe-la pour une transcription Whisper gratuite dans ton navigateur." },
        { status: 404 },
      );
    }
    if (!res.ok) {
      return NextResponse.json({ error: "L'analyse YouTube n'a pas répondu. Réessaie dans un moment." }, { status: 502 });
    }
    const data: any = await res.json();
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

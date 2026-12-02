import { NextResponse } from "next/server";
import { extractVideoId } from "../../../../lib/youtube";
import { getCurrentUser } from "../../../../lib/auth";

// Téléchargement YouTube via le worker séparé (yt-dlp + FFmpeg).
// Vercel ne peut pas faire tourner yt-dlp : la route relaye vers le
// worker dont l'URL est dans YTDLP_SERVICE_URL (jamais en dur ici).
// Sans worker configuré : 501 avec un message clair, le studio garde
// alors le chemin d'import de fichier (YouTube Studio).

export async function GET() {
  return NextResponse.json({ configured: Boolean(process.env.YTDLP_SERVICE_URL) });
}

export async function POST(req: Request) {
  const workerUrl = (process.env.YTDLP_SERVICE_URL || "").replace(/\/$/, "");
  if (!workerUrl) {
    return NextResponse.json(
      {
        error:
          "La récupération directe n'est pas disponible pour l'instant. Télécharge ta propre vidéo depuis YouTube Studio, puis importe-la ici.",
      },
      { status: 501 },
    );
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Connecte-toi pour télécharger une vidéo." }, { status: 401 });
  }
  let body: any = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
  const videoId =
    typeof body.videoId === "string" && /^[A-Za-z0-9_-]{11}$/.test(body.videoId.trim())
      ? body.videoId.trim()
      : extractVideoId(String(body.url || ""));
  if (!videoId) {
    return NextResponse.json({ error: "Ce lien YouTube ne marche pas. Colle le lien d'une vidéo YouTube." }, { status: 400 });
  }
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (process.env.YTDLP_WORKER_SECRET) {
      headers["X-Klipiz-Worker-Key"] = process.env.YTDLP_WORKER_SECRET;
    }
    const res = await fetch(`${workerUrl}/download`, {
      method: "POST",
      headers,
      body: JSON.stringify({ videoId }),
      signal: AbortSignal.timeout(300000), // 5 min max, comme côté worker
    });
    if (!res.ok || !res.body) {
      // Le détail brut du worker ne remonte jamais à l'écran : on le
      // journalise côté serveur et on renvoie un message simple, qui
      // dit ce qui s'est passé et quoi faire ensuite.
      let raw = "";
      try {
        const data = await res.json();
        if (data?.error) raw = String(data.error);
      } catch {
        // Le worker n'a pas renvoyé de JSON : on garde le message générique.
      }
      if (raw) console.error("[youtube/download] échec worker :", raw);
      let message = "On n'a pas pu récupérer cette vidéo. Essaie avec une autre, ou importe ton fichier depuis YouTube Studio.";
      if (/trop lourde/i.test(raw)) {
        message = "Cette vidéo est trop lourde pour être récupérée ici. Découpe-la en parties plus courtes.";
      } else if (/trop longue/i.test(raw)) {
        message = "Cette vidéo est trop longue pour être récupérée ici. Découpe-la en parties plus courtes.";
      } else if (/bloque|vérification|cookies/i.test(raw)) {
        message = "On n'a pas pu récupérer cette vidéo : YouTube bloque le téléchargement. Essaie avec une autre vidéo, ou importe ton fichier depuis YouTube Studio.";
      } else if (/trop de temps|trop long/i.test(raw)) {
        message = "La récupération a pris trop de temps. Réessaie avec une vidéo plus courte.";
      }
      return NextResponse.json({ error: message }, { status: res.status || 502 });
    }
    return new Response(res.body, {
      status: 200,
      headers: {
        "Content-Type": "video/mp4",
        "Content-Disposition": `attachment; filename="klipiz-${videoId}.mp4"`,
      },
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { error: "La récupération n'a pas répondu. Réessaie dans un moment." },
      { status: 502 },
    );
  }
}

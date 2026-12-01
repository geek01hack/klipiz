// Analyse YouTube — côté serveur uniquement.
// L'appel direct depuis le navigateur échoue dans certains contextes
// (origine opaque, réseau restreint) : la route /api/youtube/analyze
// fait l'appel à la place du navigateur.

export function extractVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed);
    if (url.hostname.includes("youtu.be")) return url.pathname.split("/").filter(Boolean)[0] || null;
    if (url.hostname.includes("youtube.com")) {
      const v = url.searchParams.get("v");
      if (v) return v;
      // /shorts/ID, /live/ID, /embed/ID : le dernier segment est l'ID.
      const parts = url.pathname.split("/").filter(Boolean);
      const last = parts[parts.length - 1] || null;
      return last && /^[A-Za-z0-9_-]{11}$/.test(last) ? last : null;
    }
  } catch {
    return null;
  }
  return null;
}

export type YoutubeSegment = { text: string; start: number; dur: number };

export type YoutubeAnalysis = {
  videoId: string;
  title: string;
  author: string;
  durationSeconds: number;
  hasCaptions: boolean;
  segments: YoutubeSegment[];
};

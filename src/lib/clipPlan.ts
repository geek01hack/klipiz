// Découpe d'une vidéo en clips.
// Honnêteté : tant que la sélection n'est pas validée sur le contenu,
// le score est « indicatif ». Quand la transcription (mots horodatés)
// est disponible, les clips suivent les vrais timecodes de paroles :
// on groupe les mots par passage, on fusionne les passages voisins les
// plus courts ou on partage le plus long, jusqu'au nombre demandé.

import { cleanFrenchText } from "./transcription";

export type Word = { text: string; start: number; end: number };
export type ClipPlanItem = {
  title: string;
  start: number;
  end: number;
  score: number; // indicatif
  caption: string;
  indicative: boolean;
};

export type ClipDuration = "auto" | "moins30" | "30-60" | "60-90";

export function targetSeconds(duration: ClipDuration, totalSeconds: number): number {
  if (duration === "moins30") return 25;
  if (duration === "30-60") return 45;
  if (duration === "60-90") return 75;
  // Auto : environ 45 s par clip, borné à la durée totale.
  return Math.min(45, Math.max(15, totalSeconds / 5 || 45));
}

// Nombre maximum de clips distincts possibles sur une vidéo de cette
// durée (2 déc. 2026). Les clips ne se chevauchent pas et durent au
// minimum 5 s : au-delà de totalSeconds / 5 clips, il n'y a plus de
// place pour un clip distinct. Sert à refuser AVANT le débit quand
// l'utilisateur demande plus de clips que la vidéo ne peut en donner
// (ex. 10 clips sur une vidéo de 10 s), avec un message clair.
export function maxClipsFor(totalSeconds: number): number {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return 1;
  return Math.max(1, Math.min(10, Math.floor(totalSeconds / 5)));
}

function scoreFor(wordsInClip: Word[], clipSeconds: number): number {
  // Indicatif : densité de parole dans le passage, ramenée à 58-85.
  const density = wordsInClip.length / Math.max(1, clipSeconds);
  return Math.min(85, Math.max(58, Math.round(58 + density * 12)));
}

function titleFromWords(words: Word[]): string {
  const text = cleanFrenchText(
    words
      .slice(0, 6)
      .map((w) => w.text)
      .join(" ")
      .replace(/[.,!?;:]+$/g, ""),
  );
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : "Moment";
}

// CORRIGÉ (2 déc. 2026) : garantit des plages strictement non
// chevauchantes et ordonnées. Deux causes d'overlap constatées :
// - sans transcription, la fin d'un clip (début + durée cible) dépassait
//   le début du clip suivant quand la durée cible dépassait le pas
//   régulier (ex. vidéo 60 s, 5 clips, cible 45 s : 0→45 puis 12→57) ;
// - avec transcription, Whisper peut renvoyer des mots horodatés qui se
//   chevauchent (boucles de répétition du modèle Tiny), et la fin forcée
//   à « début + 10 s minimum » pouvait dépasser le groupe suivant.
// On trie par début, on borne chaque fin au début du clip suivant et à
// la durée totale, et on abandonne un clip entièrement recouvert.
function nonOverlapping(clips: ClipPlanItem[], totalSeconds: number): ClipPlanItem[] {
  const sorted = [...clips].sort((a, b) => a.start - b.start);
  const out: ClipPlanItem[] = [];
  let cursor = 0;
  for (const c of sorted) {
    const start = Math.max(Math.round(c.start * 10) / 10, cursor);
    if (start >= totalSeconds) continue;
    let end = Math.min(Math.round(c.end * 10) / 10, totalSeconds);
    if (end <= start) {
      end = Math.min(totalSeconds, start + 5);
      if (end <= start) continue;
    }
    out.push({ ...c, start, end });
    cursor = end;
  }
  // CORRIGÉ (4 déc. 2026) : la fin de la vidéo n'était dans aucun clip
  // quand les paroles s'arrêtaient avant la fin (ex. vidéo 60 s, paroles
  // jusqu'à 57 s : le dernier clip finissait à 57 s, 57-60 s perdues).
  // Le dernier clip va désormais jusqu'à la durée exacte de la vidéo,
  // MAIS seulement si l'écart est petit (10 s maximum) : si les paroles
  // s'arrêtent bien avant la fin (ex. 20 s sur 60 s), on n'étend pas le
  // dernier clip sur du silence pur — il finit à la dernière parole.
  // Les clips restent sans chevauchement (le dernier n'a pas de suivant
  // à recouvrir). Les pauses entre passages de parole restent des trous
  // entre clips : seuls les clips suivent les paroles, la fin de vidéo
  // n'est plus jamais perdue quand elle contient du son.
  if (out.length > 0) {
    const last = out[out.length - 1];
    if (totalSeconds - last.end <= 10) {
      last.end = Math.round(totalSeconds * 10) / 10;
    }
  }
  return out;
}

export function buildClipPlan(
  totalSeconds: number,
  count: number,
  duration: ClipDuration,
  words?: Word[],
): ClipPlanItem[] {
  const n = Math.max(1, Math.min(10, Math.round(count) || 5));
  const target = targetSeconds(duration, totalSeconds);
  if (!words || words.length === 0) {
    // Sans transcription : découpage régulier, clairement indicatif.
    const segLen = totalSeconds / n;
    return nonOverlapping(
      Array.from({ length: n }, (_, i) => {
        const start = Math.round(i * segLen * 10) / 10;
        const end = Math.round(Math.min(totalSeconds, start + target) * 10) / 10;
        return {
          title: `Moment ${i + 1}`,
          start,
          end: end > start ? end : totalSeconds,
          score: 58 + ((i * 13) % 28),
          caption: "",
          indicative: true,
        };
      }),
      totalSeconds,
    );
  }

  // Avec transcription : passages = groupes de mots séparés par une pause > 1,5 s.
  const groups: Word[][] = [];
  let current: Word[] = [];
  for (const w of words) {
    if (current.length > 0 && w.start - current[current.length - 1].end > 1.5) {
      groups.push(current);
      current = [];
    }
    current.push(w);
  }
  if (current.length) groups.push(current);

  // Fusionner les groupes les plus courts jusqu'à atteindre n groupes.
  let merged = groups.map((g) => ({
    words: g,
    start: g[0].start,
    end: g[g.length - 1].end,
  }));
  while (merged.length > n) {
    let best = 0;
    let bestLen = Infinity;
    for (let i = 0; i < merged.length - 1; i++) {
      const len = merged[i].end - merged[i].start + (merged[i + 1].end - merged[i + 1].start);
      if (len < bestLen) {
        bestLen = len;
        best = i;
      }
    }
    merged.splice(best, 2, {
      words: [...merged[best].words, ...merged[best + 1].words],
      start: merged[best].start,
      end: merged[best + 1].end,
    });
  }
  // Partager le groupe le plus long si on en a trop peu.
  while (merged.length < n) {
    let longest = 0;
    for (let i = 1; i < merged.length; i++) {
      if (merged[i].end - merged[i].start > merged[longest].end - merged[longest].start) longest = i;
    }
    const g = merged[longest];
    const mid = Math.floor(g.words.length / 2);
    if (mid < 1) break;
    merged.splice(
      longest,
      1,
      { words: g.words.slice(0, mid), start: g.words[0].start, end: g.words[mid - 1].end },
      { words: g.words.slice(mid), start: g.words[mid].start, end: g.words[g.words.length - 1].end },
    );
  }

  return nonOverlapping(
    merged.slice(0, n).map((g) => {
      const start = Math.max(0, Math.round(g.start * 10) / 10);
      const end = Math.round(Math.min(totalSeconds, Math.max(g.end, start + 10)) * 10) / 10;
      return {
        title: titleFromWords(g.words),
        start,
        end,
        score: scoreFor(g.words, end - start),
        // Nettoyage typographique français (2 déc. 2026) : si les mots
        // arrivent avec des espaces devant les apostrophes, la légende
        // du clip est nettoyée ici aussi (ce chemin sert aussi côté
        // serveur, pour les clips enregistrés en base).
        caption: cleanFrenchText(g.words.map((w) => w.text).join(" ")),
        indicative: true, // le score reste indicatif, la découpe suit les paroles
      };
    }),
    totalSeconds,
  );
}

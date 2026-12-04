// /demo — page démo de Klipiz.
// La vidéo est réelle (discours d'Emmanuel Macron, 9 mai 2022, 60 s,
// fichier public/demo/macron-9-mai-2022.webm). La transcription et les
// 5 clips affichés ci-dessous sont les données VÉRIFIÉES le 4 déc. 2026
// (test de transcription Whisper + génération des 5 clips sur cette
// vidéo) : aucun mot ni aucune plage n'est inventé. La vidéo porte des
// sous-titres espagnols incrustés dans l'image — ils font partie de la
// vidéo source et ne sont pas retirés ici.
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Démo — Klipiz",
  description:
    "Exemple réel : un discours de 60 secondes découpé en 5 clips verticaux 9:16 sous-titrés en français. Vidéo libre de droits, transcription automatique vérifiée.",
};

// Transcription automatique (Whisper) et clips vérifiés le 4 déc. 2026
// sur cette vidéo. Chaque passage est le texte transcrit de sa plage ;
// les 5 clips couvrent 0 à 57 s sur les 60 s de la vidéo.
const DEMO_CLIPS = [
  { n: 1, start: "0 s", end: "10 s", text: "Il faudra réformer aussi notre texte" },
  { n: 2, start: "10 s", end: "20 s", text: "Voix de cette réforme est la" },
  { n: 3, start: "20 s", end: "34 s", text: "Européen et je l'approuve. Mais nous" },
  { n: 4, start: "34 s", end: "47 s", text: "Qui doit être au coeur de" },
  { n: 5, start: "47 s", end: "57 s", text: "Son cœur, sans forme après définir" },
];

export default function DemoPage() {
  return (
    <div className="py-8">
      <h1 className="font-display text-3xl font-bold">Démo : 1 vidéo longue → des shorts sous-titrés</h1>
      <p className="mt-3 max-w-2xl text-dim">
        Voici ce que fait Klipiz, sur une vraie vidéo libre de droits : un extrait de 60 secondes du discours
        d&apos;Emmanuel Macron du 9 mai 2022. La transcription automatique et les 5 clips proposés sont juste
        en dessous.
      </p>

      <div className="mt-6 max-w-2xl">
        <video
          src="/demo/macron-9-mai-2022.webm"
          controls
          preload="metadata"
          className="w-full rounded-card border border-border bg-surface"
        />
        <p className="mt-2 text-xs text-dim">
          Source : discours du Président de la République à l&apos;occasion de la clôture de la Conférence sur
          l&apos;avenir de l&apos;Europe, Strasbourg, 9 mai 2022 — vidéo de l&apos;Élysée, licence CC BY 3.0.
          Texte intégral officiel :{" "}
          <a
            className="font-semibold text-accent underline"
            href="https://www.elysee.fr/front/pdf/elysee-module-19623-fr.pdf"
          >
            elysee.fr (PDF)
          </a>
          . La page exacte du fichier sur Wikimedia Commons n&apos;a pas pu être confirmée : on cite donc
          l&apos;Élysée comme source, pas Commons.
        </p>
      </div>

      <div className="mt-8 rounded-card border border-border bg-surface p-5">
        <h2 className="font-display text-xl font-bold">Transcription</h2>
        <p className="mt-2 text-sm text-dim">
          Transcription automatique de la vidéo, vérifiée le 4 décembre 2026. Chaque passage correspond à
          un des 5 clips proposés ci-dessous.
        </p>
        <ol className="mt-4 space-y-3">
          {DEMO_CLIPS.map((clip) => (
            <li key={clip.n} className="rounded-[14px] border border-border bg-surface2/60 p-4">
              <p className="text-xs font-semibold text-dim">
                Passage {clip.n} — {clip.start} à {clip.end}
              </p>
              <p className="mt-1 font-semibold">{clip.text}</p>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-xs text-dim">
          La vidéo dure 60 s ; les 5 clips couvrent 0 à 57 s.
        </p>
      </div>

      <div className="mt-6 rounded-card border border-border bg-surface p-5">
        <h2 className="font-display text-xl font-bold">Les 5 clips proposés</h2>
        <p className="mt-2 text-sm text-dim">
          Clips verticaux 9:16 proposés par Klipiz pour cette vidéo, vérifiés le 4 décembre 2026.
        </p>
        <ol className="mt-4 space-y-3">
          {DEMO_CLIPS.map((clip) => (
            <li key={clip.n} className="flex flex-wrap items-baseline gap-x-3 rounded-[14px] border border-border bg-surface2/60 p-4">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-extrabold text-accentText">
                {clip.n}
              </span>
              <span className="font-semibold">{clip.text}</span>
              <span className="text-sm text-dim">
                {clip.start} – {clip.end}
              </span>
            </li>
          ))}
        </ol>
      </div>

      <div className="mt-8 text-center">
        <Link
          href="/studio"
          className="inline-block rounded-full bg-accent px-6 py-3 font-bold text-accentText"
        >
          Essaie avec ta vidéo dans le Studio
        </Link>
        <p className="mt-2 text-xs text-dim">10 minutes gratuites à l&apos;inscription, sans carte.</p>
      </div>
    </div>
  );
}

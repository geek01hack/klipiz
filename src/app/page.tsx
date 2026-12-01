import Link from "next/link";
import Pricing from "../components/Pricing";

const FAQS = [
  {
    q: "Combien coûte Klipiz ?",
    a: "Essai gratuit : 330 crédits, 10 minutes, sans carte. Puis Base 2 000 FCFA/mois (330 crédits), Créateur 5 900 FCFA/mois (990 crédits), Pro 16 000 FCFA/mois (2 970 crédits). 33 crédits = 1 minute de vidéo source.",
  },
  {
    q: "Que se passe-t-il quand mes crédits sont épuisés ?",
    a: "Deux choix : passer au plan supérieur, ou acheter un pack de crédits (165 crédits à 1 000 FCFA, 330 à 2 000 FCFA, 990 à 5 900 FCFA). Les crédits achetés n'expirent jamais. Aucun clip n'est vendu séparément à l'unité.",
  },
  {
    q: "La transcription est-elle gratuite ?",
    a: "Oui, dans ton navigateur, avec Whisper (Tiny puis Base), en français, avec horodatage mot à mot. Ton fichier ne part pas sur un serveur. Le modèle se télécharge une fois, puis reste en cache. Tu peux aussi coller ton texte à la place.",
  },
  {
    q: "Et une vidéo YouTube ?",
    a: "Colle son URL dans le studio : Klipiz récupère le titre, la durée et les sous-titres déjà présents, gratuitement. Si la vidéo n'a pas de sous-titres, Klipiz le dit clairement et n'invente rien. Tu peux aussi télécharger la vidéo depuis le studio (bouton après l'analyse) pour la transcrire et exporter les clips ; sinon, télécharge ta propre vidéo depuis YouTube Studio, puis importe-la. Télécharger une vidéo dépend de ses droits et des conditions YouTube.",
  },
  {
    q: "Mes vidéos sont-elles gardées ?",
    a: "Non. Le traitement se fait dans ton navigateur quand c'est possible : ton fichier n'est jamais envoyé sur un serveur pour la transcription. Les clips générés restent dans ton compte.",
  },
  {
    q: "Le score de viralité est-il fiable ?",
    a: "Non, pas encore : il est indicatif. Les clips suivent les vrais timecodes des paroles quand la transcription est disponible, mais le score reste une indication, pas une promesse de vues.",
  },
];

const DEMO_WORDS = ["Je", "découpe", "ma", "vidéo", "en", "clips", "sous-titrés"];

const STEPS = [
  {
    n: "1",
    title: "Tu importes",
    text: "Un fichier vidéo, ou une URL YouTube pour récupérer ses sous-titres.",
  },
  {
    n: "2",
    title: "Tu choisis",
    text: "Le nombre de clips, de 1 à 10, et leur durée. La transcription se fait gratuitement dans ton navigateur.",
  },
  {
    n: "3",
    title: "Tu exportes",
    text: "Des clips 9:16, sous-titrés mot à mot, à télécharger et à publier.",
  },
];

const FEATURES = [
  "Découpe en clips verticaux 9:16, prêts pour TikTok, Reels et Shorts.",
  "Sous-titres animés mot à mot, en français, modifiables.",
  "Transcription gratuite dans le navigateur, sans API payante.",
  "Analyse YouTube gratuite, à partir des sous-titres déjà présents.",
  "Téléchargement YouTube possible depuis le studio, pour transcrire et exporter (720p max).",
  "Coût affiché avant chaque génération : 33 crédits = 1 minute.",
  "Prix en FCFA, par Mobile Money, avec l'euro en petit en dessous.",
];

export default function Home() {
  return (
    <div>
      <section className="grid gap-8 py-10 md:grid-cols-2 md:py-14">
        <div>
          <h1 className="font-display text-4xl font-extrabold leading-tight md:text-5xl">
            1 vidéo longue
            <br />
            <span className="text-accent">→ 10 shorts</span>
            <br />
            sous-titrés
          </h1>
          <p className="mt-4 text-base text-dim">
            Klipiz découpe ta longue vidéo en clips verticaux 9:16, sous-titrés en français,
            prêts à publier. Pour créateurs et formateurs.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/inscription"
              className="rounded-full bg-accent px-6 py-3 font-bold text-accentText"
            >
              Créer mon compte gratuit
            </Link>
            <Link
              href="/#tarifs"
              className="rounded-full border border-border px-6 py-3 font-bold"
            >
              Voir les tarifs
            </Link>
          </div>
          <ul className="mt-6 space-y-1 text-sm font-semibold">
            <li>✓ En FCFA, par Mobile Money.</li>
            <li>✓ 1re vidéo gratuite, sans carte.</li>
            <li>✓ Transcription gratuite dans ton navigateur, en test.</li>
          </ul>
        </div>
        <div className="flex flex-col items-center">
          <div
            className="relative flex w-full max-w-[280px] flex-1 flex-col justify-between overflow-hidden rounded-[14px] border border-border"
            style={{ aspectRatio: "9 / 16", background: "linear-gradient(160deg, #2b2b33, #17171c)" }}
          >
            <div className="h-24 bg-surface2/60" />
            <p className="absolute left-2 top-2 rounded bg-black/50 px-2 py-1 text-xs text-dim">
              Aperçu du style de sous-titres (démo)
            </p>
            <p
              className="px-4 pb-10 text-center text-xl font-extrabold"
              style={{ textShadow: "0 2px 10px rgba(0,0,0,.85)" }}
            >
              {DEMO_WORDS.map((w, i) => (
                <span key={i} className="klipiz-word" style={{ animationDelay: `${i * 0.45}s` }}>
                  {w}{" "}
                </span>
              ))}
            </p>
          </div>
          <p className="mt-2 text-xs text-dim">Format vertical 9:16 · mot à mot</p>
        </div>
      </section>

      <section id="fonctionnement" className="py-6">
        <h2 className="font-display text-2xl font-bold md:text-3xl">Comment ça marche, en 3 étapes</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.n} className="rounded-[14px] border border-border bg-surface p-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-lg font-extrabold text-accentText">
                {s.n}
              </span>
              <h3 className="mt-3 font-display text-lg font-bold">{s.title}</h3>
              <p className="mt-1 text-sm text-dim">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="fonctionnalites" className="py-6">
        <h2 className="font-display text-2xl font-bold md:text-3xl">Ce que fait Klipiz</h2>
        <ul className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <li key={f} className="rounded-[14px] border border-border bg-surface p-5">
              {f}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-dim">
          Ce qui est encore indicatif : la sélection des meilleurs moments et le score de
          viralité. Ils suivent les paroles transcrites quand elles sont disponibles, mais le
          score reste une indication.
        </p>
      </section>

      <section id="tarifs" className="py-6">
        <h2 className="font-display text-2xl font-bold md:text-3xl">Tarifs</h2>
        <div className="mt-4">
          <Pricing />
        </div>
      </section>

      <section id="faq" className="py-6">
        <h2 className="font-display text-2xl font-bold md:text-3xl">Questions fréquentes</h2>
        <div className="mt-4 space-y-3">
          {FAQS.map((f) => (
            <details key={f.q} className="rounded-[14px] border border-border bg-surface px-5 py-4">
              <summary className="cursor-pointer font-display text-base font-bold">{f.q}</summary>
              <p className="mt-2 text-sm text-dim">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="mt-6 rounded-[14px] border border-border bg-surface p-5 text-center">
        <h2 className="font-display text-2xl font-bold md:text-3xl">
          Ta première vidéo gratuite t&apos;attend
        </h2>
        <p className="mt-2 text-sm text-dim">
          330 crédits offerts à l&apos;inscription, soit 10 minutes de vidéo, sans carte.
        </p>
        <Link
          href="/inscription"
          className="mt-4 inline-block rounded-full bg-accent px-6 py-3 font-bold text-accentText"
        >
          Créer mon compte gratuit
        </Link>
      </section>
    </div>
  );
}

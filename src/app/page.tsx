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
    a: "Colle son URL dans le studio : Klipiz récupère le titre, la durée et les sous-titres déjà présents, gratuitement. Si la vidéo n'a pas de sous-titres, Klipiz le dit clairement et n'invente rien. Le téléchargement direct YouTube n'est pas possible dans un navigateur : télécharge ta propre vidéo depuis YouTube Studio, puis importe-la.",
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

export default function Home() {
  return (
    <div>
      <section className="py-12 text-center">
        <h1 className="text-4xl font-extrabold leading-tight">
          1 vidéo longue → 10 shorts sous-titrés
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-gray-700">
          Klipiz découpe ta longue vidéo en clips verticaux 9:16, sous-titrés en français,
          prêts à publier. Pour créateurs et formateurs.
        </p>
        <p className="mt-4 text-sm font-semibold">
          En FCFA, par Mobile Money. 1re vidéo gratuite, sans carte. Transcription gratuite dans
          ton navigateur, en test.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/inscription" className="rounded bg-nuit px-5 py-3 font-semibold text-white">
            Essayer gratuitement — 330 crédits
          </Link>
          <Link href="/studio" className="rounded border border-nuit px-5 py-3 font-semibold">
            Ouvrir le studio
          </Link>
        </div>
      </section>

      <section className="py-8">
        <h2 className="text-2xl font-bold">Comment ça marche, en 3 étapes</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border bg-white p-4">
            <p className="font-bold">1. Tu importes</p>
            <p className="mt-1 text-sm text-gray-700">
              Un fichier vidéo, ou une URL YouTube pour récupérer ses sous-titres.
            </p>
          </div>
          <div className="rounded-xl border bg-white p-4">
            <p className="font-bold">2. Tu choisis</p>
            <p className="mt-1 text-sm text-gray-700">
              Le nombre de clips, de 1 à 10, et leur durée. La transcription se fait
              gratuitement dans ton navigateur.
            </p>
          </div>
          <div className="rounded-xl border bg-white p-4">
            <p className="font-bold">3. Tu exportes</p>
            <p className="mt-1 text-sm text-gray-700">
              Des clips 9:16, sous-titrés mot à mot, à télécharger et à publier.
            </p>
          </div>
        </div>
      </section>

      <section className="py-8">
        <h2 className="text-2xl font-bold">Ce que fait Klipiz</h2>
        <ul className="mt-4 grid gap-3 text-sm md:grid-cols-2">
          <li className="rounded-xl border bg-white p-4">Découpe en clips verticaux 9:16, prêts pour TikTok, Reels et Shorts.</li>
          <li className="rounded-xl border bg-white p-4">Sous-titres animés mot à mot, en français, modifiables.</li>
          <li className="rounded-xl border bg-white p-4">Transcription gratuite dans le navigateur, sans API payante.</li>
          <li className="rounded-xl border bg-white p-4">Analyse YouTube gratuite, à partir des sous-titres déjà présents.</li>
          <li className="rounded-xl border bg-white p-4">Coût affiché avant chaque génération : 33 crédits = 1 minute.</li>
          <li className="rounded-xl border bg-white p-4">Prix en FCFA, par Mobile Money, avec l&apos;euro en petit en dessous.</li>
        </ul>
        <p className="mt-4 text-sm text-gray-600">
          Ce qui est encore indicatif : la sélection des meilleurs moments et le score de
          viralité. Ils suivent les paroles transcrites quand elles sont disponibles, mais le
          score reste une indication.
        </p>
      </section>

      <section id="tarifs" className="py-8">
        <h2 className="text-2xl font-bold">Tarifs</h2>
        <div className="mt-4">
          <Pricing />
        </div>
      </section>

      <section id="faq" className="py-8">
        <h2 className="text-2xl font-bold">Questions fréquentes</h2>
        <div className="mt-4 space-y-3">
          {FAQS.map((f) => (
            <details key={f.q} className="rounded-xl border bg-white p-4">
              <summary className="cursor-pointer font-semibold">{f.q}</summary>
              <p className="mt-2 text-sm text-gray-700">{f.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}

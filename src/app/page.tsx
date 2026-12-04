import { Fragment } from "react";
import Link from "next/link";
import Pricing from "../components/Pricing";
import { FAQS, faqJsonLd } from "../lib/faq";

// Données structurées SoftwareApplication (schema.org) : nom, description,
// prix en FCFA (devise XOF), offre gratuite de 330 crédits. Chiffres réels
// uniquement, pas de note ni d'avis inventés.
const SOFTWARE_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Klipiz",
  applicationCategory: "MultimediaApplication",
  operatingSystem: "Web",
  inLanguage: "fr",
  url: "https://klipiz.vercel.app/",
  description:
    "Klipiz découpe une longue vidéo en clips verticaux 9:16 sous-titrés en français, pour créateurs et formateurs. 33 crédits = 1 minute de vidéo source.",
  offers: [
    {
      "@type": "Offer",
      name: "Essai gratuit",
      price: "0",
      priceCurrency: "XOF",
      description: "330 crédits offerts une seule fois à l'inscription, soit 10 minutes de vidéo, sans carte.",
    },
    {
      "@type": "Offer",
      name: "Base",
      price: "2000",
      priceCurrency: "XOF",
      description: "330 crédits par mois, soit 10 minutes de vidéo.",
    },
    {
      "@type": "Offer",
      name: "Créateur",
      price: "5900",
      priceCurrency: "XOF",
      description: "990 crédits par mois, soit 30 minutes de vidéo.",
    },
    {
      "@type": "Offer",
      name: "Pro",
      price: "16000",
      priceCurrency: "XOF",
      description: "2 970 crédits par mois, soit 90 minutes de vidéo.",
    },
  ],
};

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
    text: "Le nombre de clips, de 1 à 10, et leur durée. La transcription est gratuite.",
  },
  {
    n: "3",
    title: "Tu exportes",
    text: "Des clips verticaux 9:16, sous-titrés mot à mot, à télécharger et à publier.",
  },
];

const FEATURES = [
  "Découpe en clips verticaux 9:16, prêts pour TikTok, Reels et Shorts.",
  "Sous-titres animés mot à mot, en français, modifiables.",
  "Transcription gratuite, sans rien payer en plus.",
  "Analyse YouTube gratuite, à partir des sous-titres déjà présents.",
  "Récupération de ta vidéo YouTube possible depuis le studio, pour transcrire et exporter.",
  "Coût affiché avant chaque génération : 33 crédits = 1 minute.",
  "Prix en FCFA, par Mobile Money, avec l'euro en petit en dessous.",
];

export default function Home() {
  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(SOFTWARE_JSON_LD) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd()) }}
      />
      <section className="grid gap-8 py-10 md:grid-cols-2 md:py-14">
        <div>
          <h1 className="font-display text-4xl font-extrabold leading-tight md:text-5xl">
            1 vidéo longue
            <br />
            <span className="text-accent">→ jusqu'à 10 shorts</span>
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
            <li>✓ 10 minutes gratuites, sans carte.</li>
            <li>✓ Transcription gratuite, en test.</li>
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
              {/* CORRIGÉ (4 déc. 2026) : l'espace était À L'INTÉRIEUR du
                  span .klipiz-word, qui est en display: inline-block —
                  un espace en fin de span inline-block a une largeur
                  nulle, donc les mots s'affichaient collés
                  (« Jedécoupemavidéoen clipssous-titrés »). L'espace est
                  maintenant ENTRE les spans, dans le flux du paragraphe,
                  où il a une vraie largeur. */}
              {DEMO_WORDS.map((w, i) => (
                <Fragment key={i}>
                  <span className="klipiz-word" style={{ animationDelay: `${i * 0.45}s` }}>
                    {w}
                  </span>{" "}
                </Fragment>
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
        <div className="mt-4 rounded-[14px] border border-border bg-surface p-5 text-sm">
          <h3 className="font-display font-bold">Règles d&apos;argent, sans surprise</h3>
          <ul className="mt-2 space-y-1 text-dim">
            <li>✓ Minute entamée = minute facturée : 33 crédits par minute de vidéo source, toute minute commencée compte entière.</li>
            <li>✓ Échec = crédits rendus : si la génération échoue, aucun crédit n&apos;est débité.</li>
            <li>✓ Pas d&apos;abonnement à reconduction automatique : chaque plan est un paiement unique pour un mois de crédits.</li>
            <li>✓ Remboursement : si un paiement est débité sans que tes crédits soient activés, contacte-nous — on vérifie côté SasPay et on te crédite ou on te rembourse.</li>
          </ul>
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
        <p className="mt-4 text-sm">
          <Link href="/faq" className="font-semibold text-accent underline">
            Toutes les questions et réponses sur Klipiz →
          </Link>
        </p>
      </section>

      <section className="mt-6 rounded-[14px] border border-border bg-surface p-5 text-center">
        <h2 className="font-display text-2xl font-bold md:text-3xl">
          Tes 10 minutes gratuites t&apos;attendent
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

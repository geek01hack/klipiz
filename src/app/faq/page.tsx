import type { Metadata } from "next";
import Link from "next/link";
import { FAQS, faqJsonLd } from "../../lib/faq";

export const metadata: Metadata = {
  title: "FAQ — Klipiz : prix, crédits, YouTube, export, paiement",
  description:
    "Toutes les réponses sur Klipiz : combien ça coûte (Base 2 000, Créateur 5 900, Pro 16 000 FCFA), 33 crédits = 1 minute, 330 crédits offerts à l'inscription, YouTube, clips verticaux sous-titrés et paiement Mobile Money.",
  alternates: { canonical: "https://klipiz.vercel.app/faq" },
  openGraph: {
    title: "FAQ — Klipiz : prix, crédits, YouTube, export, paiement",
    description:
      "Toutes les réponses sur Klipiz : prix en FCFA, 33 crédits = 1 minute, 330 crédits offerts, YouTube, clips verticaux sous-titrés et paiement Mobile Money.",
    url: "https://klipiz.vercel.app/faq",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Klipiz — 1 vidéo longue devient jusqu'à 10 shorts sous-titrés en français" }],
  },
};

export default function FaqPage() {
  return (
    <div className="py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd()) }}
      />
      <h1 className="font-display text-3xl font-extrabold">Questions fréquentes sur Klipiz</h1>
      <p className="mt-3 text-dim">
        Des réponses courtes et factuelles : les prix, les crédits, YouTube, l&apos;export et le
        paiement. Rien d&apos;inventé, aucune promesse de vues ou de revenus.
      </p>
      <div className="mt-6 space-y-3">
        {FAQS.map((f) => (
          <details key={f.q} className="rounded-[14px] border border-border bg-surface px-5 py-4">
            <summary className="cursor-pointer font-display text-base font-bold">{f.q}</summary>
            <p className="mt-2 text-sm text-dim">{f.a}</p>
          </details>
        ))}
      </div>
      <p className="mt-6 text-sm">
        <Link href="/inscription" className="font-semibold text-accent underline">
          Créer mon compte gratuit — 330 crédits offerts →
        </Link>
      </p>
    </div>
  );
}

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mon compte — Klipiz",
  description:
    "Ton compte Klipiz : solde de crédits, plan et packs. Base 2 000, Créateur 5 900, Pro 16 000 FCFA par mois, paiement Mobile Money.",
  alternates: { canonical: "https://klipiz.vercel.app/compte" },
  // Page privée : on ne l'indexe pas.
  robots: { index: false, follow: true },
};

export default function CompteLayout({ children }: { children: React.ReactNode }) {
  return children;
}

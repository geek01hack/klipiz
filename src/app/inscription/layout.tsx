import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Créer un compte gratuit — Klipiz",
  description:
    "Crée ton compte Klipiz gratuit : 330 crédits offerts, soit 10 minutes de vidéo, sans carte. Découpe tes vidéos en clips verticaux 9:16 sous-titrés en français.",
  alternates: { canonical: "https://klipiz.vercel.app/inscription" },
  robots: { index: true, follow: true },
  openGraph: {
    title: "Créer un compte gratuit — Klipiz",
    description:
      "330 crédits offerts à l'inscription, soit 10 minutes de vidéo, sans carte. Découpe tes vidéos en clips verticaux 9:16 sous-titrés en français.",
    url: "https://klipiz.vercel.app/inscription",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Klipiz — 1 vidéo longue devient jusqu'à 10 shorts sous-titrés en français" }],
  },
};

export default function InscriptionLayout({ children }: { children: React.ReactNode }) {
  return children;
}

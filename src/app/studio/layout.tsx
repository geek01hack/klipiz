import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Studio — Klipiz",
  description:
    "Studio Klipiz : importe ta vidéo ou colle une URL YouTube, choisis de 1 à 10 clips, transcris gratuitement en français et exporte tes clips verticaux sous-titrés.",
  alternates: { canonical: "https://klipiz.vercel.app/studio" },
  // Le studio demande une connexion : on ne l'indexe pas.
  robots: { index: false, follow: true },
};

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return children;
}

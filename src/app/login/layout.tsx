import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Se connecter — Klipiz",
  description:
    "Connecte-toi à Klipiz pour découper tes vidéos en clips verticaux 9:16 sous-titrés en français. Par email ou avec Google.",
  alternates: { canonical: "https://klipiz.vercel.app/login" },
  robots: { index: true, follow: true },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}

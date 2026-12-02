import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mot de passe oublié — Klipiz",
  description: "Reçois un lien pour réinitialiser ton mot de passe Klipiz.",
  alternates: { canonical: "https://klipiz.vercel.app/mot-de-passe-oublie" },
  robots: { index: false, follow: false },
};

export default function MotDePasseOublieLayout({ children }: { children: React.ReactNode }) {
  return children;
}

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Réinitialiser ton mot de passe — Klipiz",
  description: "Choisis un nouveau mot de passe pour ton compte Klipiz.",
  alternates: { canonical: "https://klipiz.vercel.app/reinitialiser-mot-de-passe" },
  robots: { index: false, follow: false },
};

export default function ReinitialiserMotDePasseLayout({ children }: { children: React.ReactNode }) {
  return children;
}

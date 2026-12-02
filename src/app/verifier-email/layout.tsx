import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Vérifier ton e-mail — Klipiz",
  description: "Confirme ton adresse e-mail Klipiz.",
  alternates: { canonical: "https://klipiz.vercel.app/verifier-email" },
  // Page privée : on ne l'indexe pas.
  robots: { index: false, follow: false },
};

export default function VerifierEmailLayout({ children }: { children: React.ReactNode }) {
  return children;
}

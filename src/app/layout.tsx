import type { Metadata } from "next";
import "./globals.css";
import Header from "../components/Header";

export const metadata: Metadata = {
  title: "Klipiz — 1 vidéo longue → 10 shorts sous-titrés",
  description:
    "Klipiz découpe une longue vidéo en clips verticaux 9:16 sous-titrés en français, pour créateurs et formateurs. En FCFA, par Mobile Money. 1re vidéo gratuite, sans carte.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <Header />
        <main className="mx-auto max-w-5xl px-4 pb-16">{children}</main>
        <footer className="border-t border-gray-200 py-8 text-center text-sm text-gray-500">
          <p>Klipiz — En FCFA, par Mobile Money. Transcription gratuite dans ton navigateur, en test.</p>
          <p className="mt-1">Aucun utilisateur, témoignage ou résultat inventé.</p>
        </footer>
      </body>
    </html>
  );
}

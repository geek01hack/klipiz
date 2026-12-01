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
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <Header />
        <main className="mx-auto max-w-6xl px-4 pb-16">{children}</main>
        <footer className="border-t border-border py-8 text-center text-xs text-dim">
          <p>Klipiz — En FCFA, par Mobile Money. Transcription gratuite dans ton navigateur, en test.</p>
          <p className="mt-1">Aucun utilisateur, témoignage ou résultat inventé.</p>
        </footer>
      </body>
    </html>
  );
}

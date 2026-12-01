import type { Metadata } from "next";
import "./globals.css";
import Header from "../components/Header";

export const metadata: Metadata = {
  metadataBase: new URL("https://klipiz.vercel.app"),
  title: "Klipiz — 1 vidéo longue → 10 shorts sous-titrés",
  description:
    "Klipiz découpe une longue vidéo en clips verticaux 9:16 sous-titrés en français, pour créateurs et formateurs. En FCFA, par Mobile Money. 1re vidéo gratuite, sans carte.",
  alternates: { canonical: "https://klipiz.vercel.app/" },
  icons: {
    icon: "/favicon.svg",
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    type: "website",
    locale: "fr_FR",
    url: "https://klipiz.vercel.app/",
    siteName: "Klipiz",
    title: "Klipiz — 1 vidéo longue → 10 shorts sous-titrés",
    description:
      "Klipiz découpe une longue vidéo en clips verticaux 9:16 sous-titrés en français, pour créateurs et formateurs. En FCFA, par Mobile Money. 1re vidéo gratuite, sans carte.",
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "Klipiz — 1 vidéo longue devient 10 shorts sous-titrés en français",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Klipiz — 1 vidéo longue → 10 shorts sous-titrés",
    description:
      "Klipiz découpe une longue vidéo en clips verticaux 9:16 sous-titrés en français, pour créateurs et formateurs. En FCFA, par Mobile Money. 1re vidéo gratuite, sans carte.",
    images: ["/og.png"],
  },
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

import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Mentions légales — Klipiz",
  description:
    "Mentions légales de Klipiz : éditeur, hébergement, données personnelles et cookies.",
  alternates: { canonical: "https://klipiz.vercel.app/mentions-legales" },
};

export default function MentionsLegalesPage() {
  return (
    <div className="mx-auto max-w-3xl py-8">
      <h1 className="font-display text-3xl font-extrabold">Mentions légales</h1>

      <h2 className="mt-8 font-display text-xl font-bold">Éditeur</h2>
      <p className="mt-2 text-sm text-dim">
        Klipiz — service édité par Chris LOKOSSOU, Abomey-Calavi, Bénin.
        Contact : voir la{" "}
        <Link className="font-semibold text-accent underline" href="/contact">page Contact</Link>.
      </p>

      <h2 className="mt-8 font-display text-xl font-bold">Hébergement</h2>
      <p className="mt-2 text-sm text-dim">
        Site hébergé par Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis
        (vercel.com). Le téléchargement des vidéos YouTube passe par un serveur dédié (worker
        yt-dlp) hébergé par Render (render.com).
      </p>

      <h2 className="mt-8 font-display text-xl font-bold">Données personnelles</h2>
      <p className="mt-2 text-sm text-dim">
        Klipiz collecte uniquement ce qui sert le service : ton email et ton mot de passe (chiffré)
        pour ton compte, ton solde de crédits, tes projets et clips générés, et l&apos;historique de
        tes paiements (montant, statut, sans jamais stocker tes coordonnées bancaires ni ton
        numéro Mobile Money — le paiement est traité par SasPay). Ta vidéo n&apos;est jamais
        envoyée sur un serveur pour la transcription : elle est traitée dans ton navigateur.
      </p>
      <p className="mt-2 text-sm text-dim">
        Tes clips sont conservés 7 jours dans ton compte, puis supprimés automatiquement. Tu peux
        demander la suppression de ton compte et de tes données à tout moment via la{" "}
        <Link className="font-semibold text-accent underline" href="/contact">page Contact</Link>.
      </p>

      <h2 className="mt-8 font-display text-xl font-bold">Cookies</h2>
      <p className="mt-2 text-sm text-dim">
        Klipiz utilise un seul cookie, strictement nécessaire : la session de connexion (30
        jours). Aucun cookie publicitaire, aucun suivi tiers.
      </p>

      <h2 className="mt-8 font-display text-xl font-bold">Propriété intellectuelle</h2>
      <p className="mt-2 text-sm text-dim">
        Tu gardes tous les droits sur tes vidéos et tes clips exportés. N&apos;importe que des
        vidéos dont tu as les droits.
      </p>
    </div>
  );
}

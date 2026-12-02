// /demo — page démo de Klipiz.
// HONNÊTETÉ : la vidéo est réelle (discours d'Emmanuel Macron, 9 mai
// 2022, 60 s, fichier public/demo/macron-9-mai-2022.webm), mais la
// transcription Whisper et les 5 clips proposés ne sont PAS encore
// affichés ici : le test du 1er déc. 2026 a bien transcrit cette vidéo
// (420 mots, modèle Tiny), mais le texte transcrit n'a été sauvegardé
// nulle part — ni dans le code, ni dans un fichier. On n'invente donc
// aucun mot et aucune plage de clip. La page montre la vidéo et explique
// comment brancher la vraie démo (voir « Comment brancher la vraie
// démo » plus bas et le README, section « Page démo »).
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Démo — Klipiz",
  description:
    "Exemple réel : un discours de 60 secondes découpé en clips verticaux 9:16 sous-titrés en français. Vidéo libre de droits, transcription à venir.",
};

export default function DemoPage() {
  return (
    <div className="py-8">
      <h1 className="font-display text-3xl font-bold">Démo : 1 vidéo longue → des shorts sous-titrés</h1>
      <p className="mt-3 max-w-2xl text-dim">
        Voici ce que fait Klipiz, sur une vraie vidéo libre de droits : un extrait de 60 secondes du discours
        d&apos;Emmanuel Macron du 9 mai 2022. La transcription et les clips proposés arrivent juste en dessous —
        pour l&apos;instant, la page montre la vidéo et dit clairement ce qui manque.
      </p>

      <div className="mt-6 max-w-2xl">
        <video
          src="/demo/macron-9-mai-2022.webm"
          controls
          preload="metadata"
          className="w-full rounded-card border border-border bg-surface"
        />
        <p className="mt-2 text-xs text-dim">
          Source : discours du Président de la République à l&apos;occasion de la clôture de la Conférence sur
          l&apos;avenir de l&apos;Europe, Strasbourg, 9 mai 2022 — vidéo de l&apos;Élysée, licence CC BY 3.0.
          Texte intégral officiel :{" "}
          <a
            className="font-semibold text-accent underline"
            href="https://www.elysee.fr/front/pdf/elysee-module-19623-fr.pdf"
          >
            elysee.fr (PDF)
          </a>
          . La page exacte du fichier sur Wikimedia Commons n&apos;a pas pu être confirmée : on cite donc
          l&apos;Élysée comme source, pas Commons.
        </p>
      </div>

      <div className="mt-8 rounded-card border border-border bg-surface p-5">
        <h2 className="font-display text-xl font-bold">Démo réelle à venir : vidéo + transcription vérifiées</h2>
        <p className="mt-2 text-sm text-dim">
          La transcription Whisper et les 5 clips proposés ne sont pas affichés ici, parce que le texte transcrit
          lors du test du 1er déc. 2026 n&apos;a été sauvegardé nulle part. On ne montre pas de mots inventés.
        </p>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
          <li>Ouvre le Studio et importe la vidéo ci-dessus (télécharge-la depuis cette page, ou prends le fichier dans le dépôt : <code>public/demo/macron-9-mai-2022.webm</code>).</li>
          <li>Lance la transcription Whisper (modèle Base, français) et laisse-la finir : le texte et les mots horodatés s&apos;affichent dans le Studio.</li>
          <li>Génère 5 clips, vérifie qu&apos;ils ne se chevauchent pas et note leurs plages (début – fin) et leurs titres.</li>
          <li>Crée <code>src/app/demo/demo-data.ts</code> avec la transcription (texte + mots horodatés) et les 5 clips, puis remplace l&apos;encadré ci-dessous par ces vraies données.</li>
          <li>Re-teste la page /demo sur téléphone et sur ordinateur avant de la partager.</li>
        </ol>
      </div>

      <div className="mt-6 rounded-card border border-border bg-surface p-5">
        <h2 className="font-display text-xl font-bold">Transcription (à venir)</h2>
        <p className="mt-2 text-sm text-dim">
          Exemple généré par Whisper, à vérifier : aucun texte n&apos;est affiché ici pour l&apos;instant, parce
          qu&apos;aucune transcription vérifiée de cette vidéo n&apos;existe dans le dépôt.
        </p>
        <h2 className="mt-6 font-display text-xl font-bold">Les 5 clips proposés (à venir)</h2>
        <p className="mt-2 text-sm text-dim">
          Aucune plage de clip n&apos;est affichée ici pour l&apos;instant : les plages du test du 1er déc. 2026
          n&apos;ont pas été sauvegardées (et les clips 4 et 5 se chevauchaient, donc elles étaient fausses).
        </p>
      </div>

      <div className="mt-8 text-center">
        <Link
          href="/studio"
          className="inline-block rounded-full bg-accent px-6 py-3 font-bold text-accentText"
        >
          Essaie avec ta vidéo dans le Studio
        </Link>
        <p className="mt-2 text-xs text-dim">10 minutes gratuites à l&apos;inscription, sans carte.</p>
      </div>
    </div>
  );
}

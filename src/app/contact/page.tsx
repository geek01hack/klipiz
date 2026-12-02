import type { Metadata } from "next";
import { SUPPORT_WHATSAPP_URL, SUPPORT_DELAY } from "../../lib/contact";

export const metadata: Metadata = {
  title: "Contact — Klipiz",
  description:
    "Contacter le support Klipiz par WhatsApp : réponse sous 2 à 4 heures ouvrées. Paiement, crédits, export, transcription.",
  alternates: { canonical: "https://klipiz.vercel.app/contact" },
};

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-3xl py-8">
      <h1 className="font-display text-3xl font-extrabold">Contact</h1>
      <p className="mt-3 text-dim">
        Une question sur un paiement, tes crédits, un export ou une transcription ? Écris-nous
        sur WhatsApp — c&apos;est le canal de support de Klipiz.
      </p>
      <div className="mt-6 rounded-[14px] border border-border bg-surface p-5">
        <p className="font-display font-bold">Support WhatsApp</p>
        <p className="mt-1 text-sm text-dim">
          Réponse sous {SUPPORT_DELAY}. En français. Dis-nous ton email de compte et, pour un
          problème de paiement, la date et l&apos;heure approximatives du paiement.
        </p>
        <a
          href={SUPPORT_WHATSAPP_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-block rounded-full bg-accent px-6 py-3 font-bold text-accentText"
        >
          Écrire sur WhatsApp
        </a>
      </div>
      <div className="mt-6 rounded-[14px] border border-border bg-surface p-5 text-sm">
        <p className="font-display font-bold">Avant d&apos;écrire, vérifie :</p>
        <ul className="mt-2 space-y-1 text-dim">
          <li>• Paiement non confirmé ? Attends quelques minutes : la vérification côté SasPay peut prendre un moment, puis actualise ton compte.</li>
          <li>• Crédits insuffisants ? Le coût (33 crédits = 1 minute, minute entamée = minute facturée) est affiché dans le studio avant chaque génération.</li>
          <li>• Export sans son ? Vérifie que ta vidéo source a bien une piste audio.</li>
          <li>• Transcription refusée ? Au-delà de 60 minutes, découpe ta vidéo d&apos;abord.</li>
        </ul>
      </div>
    </div>
  );
}

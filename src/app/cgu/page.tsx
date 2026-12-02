import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Conditions générales d'utilisation — Klipiz",
  description:
    "Conditions générales d'utilisation de Klipiz : crédits, prix en FCFA, paiement SasPay, conservation des clips 7 jours, résiliation et remboursement.",
  alternates: { canonical: "https://klipiz.vercel.app/cgu" },
};

export default function CguPage() {
  return (
    <div className="mx-auto max-w-3xl py-8">
      <h1 className="font-display text-3xl font-extrabold">Conditions générales d&apos;utilisation</h1>
      <p className="mt-2 text-sm text-dim">Dernière mise à jour : 2 décembre 2026. Klipiz est un service en cours de lancement : ces conditions disent ce qui fonctionne aujourd&apos;hui, sans promettre ce qui n&apos;existe pas encore.</p>

      <h2 className="mt-8 font-display text-xl font-bold">1. Le service</h2>
      <p className="mt-2 text-sm text-dim">
        Klipiz découpe une longue vidéo en clips verticaux 9:16 sous-titrés en français, pour
        créateurs et formateurs. Tu choisis de 1 à 10 clips par vidéo, et leur durée. La
        transcription se fait gratuitement dans ton navigateur (Whisper) ; l&apos;analyse YouTube
        utilise les sous-titres déjà présents sur la vidéo. La sélection des meilleurs moments et
        le score de viralité sont indicatifs, pas une promesse de vues.
      </p>

      <h2 className="mt-8 font-display text-xl font-bold">2. Compte et crédits</h2>
      <p className="mt-2 text-sm text-dim">
        À l&apos;inscription, tu reçois 330 crédits offerts, soit 10 minutes de vidéo, sans carte,
        une seule fois. Ensuite : Base 2 000 FCFA/mois (330 crédits), Créateur 5 900 FCFA/mois
        (990 crédits), Pro 16 000 FCFA/mois (2 970 crédits). Packs : 165 crédits à 1 000 FCFA,
        330 à 2 000 FCFA, 990 à 5 900 FCFA. Les crédits achetés en pack n&apos;expirent jamais ;
        les crédits mensuels se réinitialisent chaque mois. Les crédits d&apos;essai ne se
        réinitialisent pas.
      </p>
      <p className="mt-2 text-sm text-dim">
        33 crédits = 1 minute de vidéo source, et toute minute entamée est facturée entière :
        une vidéo de 61 secondes coûte 66 crédits. Le coût est affiché dans le studio avant
        chaque génération et dépend uniquement de la durée de la vidéo source. Acheter un plan
        remplace tes crédits mensuels actuels par ceux du nouveau plan : les crédits mensuels
        restants sont perdus. Tes crédits achetés en pack ne sont pas touchés.
      </p>

      <h2 className="mt-8 font-display text-xl font-bold">3. Paiement</h2>
      <p className="mt-2 text-sm text-dim">
        Le paiement se fait par SasPay, en Mobile Money (MTN, Moov, Celtiis) ou par carte, en
        FCFA. Le prix affiché en FCFA est celui que tu paies ; l&apos;équivalent en euros est
        indicatif, au taux de 1 € = 655,957 FCFA. Le crédit (plan ou pack) n&apos;est appliqué
        qu&apos;après vérification du paiement côté SasPay. Il n&apos;y a pas d&apos;abonnement à
        reconduction automatique : chaque plan est un paiement unique pour un mois de crédits.
        Pour arrêter, tu ne renouvelles simplement pas — rien ne sera prélevé.
      </p>

      <h2 className="mt-8 font-display text-xl font-bold">4. Échec et remboursement</h2>
      <p className="mt-2 text-sm text-dim">
        Si la génération échoue, aucun crédit n&apos;est débité : le débit et la création des
        clips se font dans la même opération. Si un paiement a été débité sans que tes crédits ou
        ton plan soient activés, contacte-nous via la{" "}
        <Link className="font-semibold text-accent underline" href="/contact">page Contact</Link>{" "}
        : on vérifie le paiement côté SasPay et on te crédite ou on te rembourse. Les crédits
        déjà utilisés pour générer des clips ne sont pas remboursables.
      </p>

      <h2 className="mt-8 font-display text-xl font-bold">5. Tes vidéos et tes clips</h2>
      <p className="mt-2 text-sm text-dim">
        Ton fichier vidéo n&apos;est jamais envoyé sur un serveur pour la transcription : elle se
        fait dans ton navigateur. Les clips générés sont conservés 7 jours dans ton compte, puis
        supprimés automatiquement : exporte tes clips avant ce délai. Tu restes responsable de
        tes vidéos : n&apos;importe que des vidéos dont tu as les droits, et respecte les
        conditions YouTube si tu utilises une URL YouTube. Les clips sont exportés en MP4
        9:16 1080×1920 (WebM sur les navigateurs qui ne savent pas faire du MP4). Les comptes gratuits exportent avec
        un filigrane discret « Klipiz » ; les plans payants exportent sans filigrane.
      </p>

      <h2 className="mt-8 font-display text-xl font-bold">6. Limites connues</h2>
      <p className="mt-2 text-sm text-dim">
        La transcription est en test : vérifie les sous-titres avant de publier. Au-delà de 30
        minutes, un avertissement s&apos;affiche avant de lancer la transcription ; au-delà de
        60 minutes, elle est refusée. Pour une vidéo YouTube, les sous-titres suivent les
        segments de sous-titres YouTube, affichés segment par segment (pas mot à mot).
      </p>

      <h2 className="mt-8 font-display text-xl font-bold">7. Contact</h2>
      <p className="mt-2 text-sm text-dim">
        Support par WhatsApp, réponse sous 2 à 4 heures ouvrées — voir la{" "}
        <Link className="font-semibold text-accent underline" href="/contact">page Contact</Link>.
      </p>
    </div>
  );
}

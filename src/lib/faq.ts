// FAQ Klipiz — une seule source de vérité, utilisée par la landing
// (section FAQ) et par la page /faq. Chiffres réels uniquement :
// 33 crédits = 1 minute de vidéo source, 330 crédits offerts une seule
// fois à l'inscription, Base 2 000 / Créateur 5 900 / Pro 16 000 FCFA,
// packs 1 000 / 2 000 / 5 900 FCFA. Rien d'inventé, aucune promesse
// sur un résultat (vues, revenus) ou une fonction qui n'existe pas.

export type FaqItem = { q: string; a: string };

export const FAQS: FaqItem[] = [
  {
    q: "Combien coûte Klipiz ?",
    a: "Essai gratuit : 330 crédits, 10 minutes, sans carte, une seule fois à l'inscription. Puis Base 2 000 FCFA/mois (330 crédits), Créateur 5 900 FCFA/mois (990 crédits), Pro 16 000 FCFA/mois (2 970 crédits). 33 crédits = 1 minute de vidéo source.",
  },
  {
    q: "Comment fonctionne l'essai gratuit ?",
    a: "À l'inscription, tu reçois 330 crédits, soit 10 minutes de vidéo, sans carte bancaire. Les crédits d'essai ne se réinitialisent pas : c'est une offre unique. Quand ils sont épuisés, tu passes à un plan payant ou tu achètes un pack de crédits.",
  },
  {
    q: "Que se passe-t-il quand mes crédits sont épuisés ?",
    a: "Deux choix : passer au plan supérieur, ou acheter un pack de crédits (165 crédits à 1 000 FCFA, 330 à 2 000 FCFA, 990 à 5 900 FCFA). Les crédits achetés n'expirent jamais. Aucun clip n'est vendu séparément à l'unité.",
  },
  {
    q: "Comment payer ? Mobile Money accepté ?",
    a: "Oui. Le paiement se fait par SasPay, en Mobile Money (MTN, Moov, Celtiis) ou par carte, en FCFA. Le prix affiché en FCFA est celui que tu paies ; l'équivalent en euros est indicatif, au taux de 1 € = 655,957 FCFA.",
  },
  {
    q: "La transcription est-elle gratuite ?",
    a: "Oui, dans ton navigateur, avec Whisper (Base par défaut, Tiny en option si tu veux aller vite), en français, avec horodatage mot à mot. Ton fichier ne part pas sur un serveur. Le modèle se télécharge une fois, puis reste en cache. Tu peux aussi coller ton texte à la place. La transcription est en test : vérifie les sous-titres avant de publier.",
  },
  {
    q: "Combien de clips puis-je faire à partir d'une vidéo ?",
    a: "Tu choisis de 1 à 10 clips par vidéo (5 par défaut), et leur durée : automatique, moins de 30 secondes, 30 à 60 secondes ou 60 à 90 secondes. Le coût dépend seulement de la durée de la vidéo source : 33 crédits par minute.",
  },
  {
    q: "Et une vidéo YouTube ?",
    a: "Colle son URL dans le studio : Klipiz récupère le titre, la durée et les sous-titres déjà présents, gratuitement. Si la vidéo n'a pas de sous-titres, Klipiz le dit clairement et n'invente rien. Tu peux aussi télécharger la vidéo depuis le studio (bouton après l'analyse) pour la transcrire et exporter les clips ; sinon, télécharge ta propre vidéo depuis YouTube Studio, puis importe-la. Télécharger une vidéo dépend de ses droits et des conditions YouTube.",
  },
  {
    q: "Dans quel format sont exportés les clips ?",
    a: "En WebM vertical 9:16 (540×960), avec les sous-titres incrustés mot à mot quand les horodatages existent, sinon la ligne entière. Le clip entier est exporté, sans limite de durée. Les comptes gratuits exportent avec un filigrane discret « Klipiz » ; les plans payants exportent sans filigrane.",
  },
  {
    q: "Mes vidéos sont-elles gardées ?",
    a: "Non. Le traitement se fait dans ton navigateur quand c'est possible : ton fichier n'est jamais envoyé sur un serveur pour la transcription. Les clips générés restent dans ton compte.",
  },
  {
    q: "Le score de viralité est-il fiable ?",
    a: "Non, pas encore : il est indicatif. Les clips suivent les vrais timecodes des paroles quand la transcription est disponible, mais le score reste une indication, pas une promesse de vues.",
  },
];

/** Données structurées FAQPage (schema.org) pour la visibilité GEO/SEO. */
export function faqJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

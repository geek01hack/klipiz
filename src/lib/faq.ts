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
    q: "Comment sont comptés les crédits ?",
    a: "33 crédits = 1 minute de vidéo source, et toute minute entamée est facturée entière : une vidéo de 61 secondes coûte 66 crédits (2 minutes × 33), une vidéo de 10 secondes coûte 33 crédits. Le coût est affiché dans le studio avant chaque génération, et il dépend uniquement de la durée de la vidéo source, pas du nombre de clips.",
  },
  {
    q: "Et si la génération échoue ?",
    a: "Si la génération échoue, aucun crédit n'est débité : le débit et la création des clips se font dans la même opération, donc un échec avant la création des clips ne coûte rien. Si ton solde a quand même baissé sans que tes clips apparaissent, contacte-nous via la page Contact en précisant la date et l'heure : on vérifie et on te rend tes crédits.",
  },
  {
    q: "Comment résilier ? Et se faire rembourser ?",
    a: "Il n'y a pas d'abonnement à reconduction automatique : chaque plan est un paiement unique pour un mois de crédits. Pour arrêter, tu ne renouvelles simplement pas — rien ne sera prélevé. Remboursement : si un paiement a été débité sans que tes crédits ou ton plan soient activés, contacte-nous via la page Contact : on vérifie le paiement côté SasPay et on te crédite ou on te rembourse. Les crédits déjà utilisés pour générer des clips ne sont pas remboursables.",
  },
  {
    q: "La transcription est-elle gratuite ?",
    a: "Oui, dans ton navigateur, avec Whisper (Base par défaut, Tiny en option si tu veux aller vite), en français, avec horodatage mot à mot. Ton fichier ne part pas sur un serveur. Le modèle se télécharge une fois, puis reste en cache. Tu peux aussi coller ton texte à la place. La transcription est en test : vérifie les sous-titres avant de publier. Limite : au-delà de 30 minutes, un avertissement s'affiche avant de lancer ; au-delà de 60 minutes, la transcription est refusée — découpe ta vidéo d'abord.",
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
    a: "En MP4 vertical 9:16 (1080×1920), avec le son de la vidéo source quand elle en a une, et les sous-titres incrustés. Le MP4 marche sur Safari (iPhone, Mac) et sur les navigateurs récents (Chrome, Edge, Firefox) ; sur les navigateurs plus anciens qui ne savent pas faire du MP4, l'export se fait en WebM 9:16, même qualité d'image — convertis-le en MP4 si ton application l'exige. Pour une vidéo importée et transcrite avec Whisper, les sous-titres sont mot à mot (le mot en cours est surligné). Pour une vidéo YouTube, les sous-titres viennent des segments de sous-titres YouTube : l'export les affiche segment par segment, pas mot à mot. Le clip entier est exporté, sans limite de durée. Les comptes gratuits exportent avec un filigrane discret « Klipiz » ; les plans payants exportent sans filigrane.",
  },
  {
    q: "Mes vidéos sont-elles gardées ?",
    a: "Non. Le traitement se fait dans ton navigateur quand c'est possible : ton fichier n'est jamais envoyé sur un serveur pour la transcription. Les clips générés restent dans ton compte 7 jours, puis sont supprimés automatiquement : exporte tes clips avant ce délai.",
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

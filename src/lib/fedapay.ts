// FedaPay — PLACEHOLDER, À BRANCHER. Aucun vrai paiement n'est branché.
// Ne pas mettre de clé en dur ici : elles viennent de .env.local
// (FEDAPAY_API_KEY, FEDAPAY_PUBLIC_KEY, FEDAPAY_ENVIRONMENT).
//
// Étapes pour brancher (à faire une fois le compte marchand créé) :
// 1. Créer un compte sur fedapay.com, passer en production après KYC.
// 2. Renseigner FEDAPAY_API_KEY / FEDAPAY_PUBLIC_KEY dans Vercel / Railway.
// 3. Implémenter createCheckout() ci-dessous avec l'API FedaPay
//    (créer une transaction, récupérer le lien de paiement, rediriger).
// 4. Implémenter le webhook /api/fedapay/webhook : vérifier la signature
//    avec FEDAPAY_WEBHOOK_SECRET, puis créditer le plan / le pack.
// 5. Tester en sandbox avec un vrai paiement test avant d'ouvrir.
//
// Tarifs Bénin affichés en octobre 2026, à reconfirmer sur fedapay.com/pricing :
//   MTN / Moov / Celtiis : 1,80 % par paiement
//   Cartes Visa / Mastercard : 3,60 %
//   Aucun abonnement mensuel, retrait gratuit vers Mobile Money,
//   3 500 FCFA vers un compte bancaire.
// Exemple : un abonnement Créateur à 5 900 FCFA payé par MTN MoMo
// coûte environ 106 FCFA de frais, soit environ 5 794 FCFA encaissés.

export const FEDAPAY_FEES = {
  mobileMoneyPercent: 1.8,
  cardPercent: 3.6,
  monthlyFeeFcfa: 0,
};

export function fedapayConfigured(): boolean {
  return Boolean(process.env.FEDAPAY_API_KEY && process.env.FEDAPAY_PUBLIC_KEY);
}

export type CheckoutRequest = {
  userId: string;
  kind: "plan" | "pack";
  ref: string; // plan id (base/createur/pro) ou pack id (pack165/330/990)
  amountFcfa: number;
  description: string;
};

export async function createCheckout(_req: CheckoutRequest): Promise<{ checkoutUrl: string }> {
  // PLACEHOLDER : tant que les clés ne sont pas renseignées, on refuse
  // proprement au lieu d'inventer un paiement.
  throw new Error(
    "Paiement FedaPay non branché : renseignez FEDAPAY_API_KEY et FEDAPAY_PUBLIC_KEY, puis implémentez createCheckout() dans src/lib/fedapay.ts.",
  );
}

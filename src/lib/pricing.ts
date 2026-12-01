// Klipiz — grille unique, à utiliser partout (landing, studio, compte, API).
// Ne pas dupliquer ces chiffres ailleurs : importer ce fichier.
// 33 crédits = 1 minute de vidéo source. Taux : 1 € = 655,957 FCFA.

export const CREDITS_PER_MINUTE = 33;
export const FREE_CREDITS = 330; // 10 minutes, à l'inscription, sans carte
export const EUR_RATE = 655.957;

export function eurLabel(fcfa: number): string {
  const eur = fcfa / EUR_RATE;
  return `environ ${eur.toFixed(2).replace(".", ",")} €`;
}

export function creditsForSeconds(seconds: number): number {
  // Toute minute entamée est facturée entière (comme chez ViraClip).
  return Math.ceil(seconds / 60) * CREDITS_PER_MINUTE;
}

export type PlanId = "free" | "base" | "createur" | "pro";

export const PLANS: Record<
  PlanId,
  { id: PlanId; name: string; priceFcfa: number; credits: number; minutes: number; popular?: boolean }
> = {
  free: { id: "free", name: "Essai", priceFcfa: 0, credits: 330, minutes: 10 },
  base: { id: "base", name: "Base", priceFcfa: 2000, credits: 330, minutes: 10 },
  createur: { id: "createur", name: "Créateur", priceFcfa: 5900, credits: 990, minutes: 30, popular: true },
  pro: { id: "pro", name: "Pro", priceFcfa: 16000, credits: 2970, minutes: 90 },
};

export const PLAN_ORDER: PlanId[] = ["free", "base", "createur", "pro"];

export type PackId = "pack165" | "pack330" | "pack990";

export const PACKS: Record<
  PackId,
  { id: PackId; name: string; priceFcfa: number; credits: number; minutes: number }
> = {
  pack165: { id: "pack165", name: "Pack 5 minutes", priceFcfa: 1000, credits: 165, minutes: 5 },
  pack330: { id: "pack330", name: "Pack 10 minutes", priceFcfa: 2000, credits: 330, minutes: 10 },
  pack990: { id: "pack990", name: "Pack 30 minutes", priceFcfa: 5900, credits: 990, minutes: 30 },
};

export const PACK_ORDER: PackId[] = ["pack165", "pack330", "pack990"];

// Aucun achat à l'unité par clip : l'offre « 500 FCFA le clip » a été
// enlevée sur décision de Chris (28 nov. 2026) et ne doit pas revenir.

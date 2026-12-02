// SasPay (saspay.me) — paiement Mobile Money / carte pour Klipiz.
// Sources : UNIQUEMENT la documentation officielle SasPay
//   - https://docs.saspay.me/ (accueil)
//   - https://docs.saspay.me/api-reference/introduction (base URL, auth, enveloppe, erreurs)
//   - https://docs.saspay.me/api-reference/openapi.json (spécification OpenAPI, fait foi)
//   - https://docs.saspay.me/api-reference/payments/checkout-create (POST /checkout-sessions/)
//   - https://docs.saspay.me/api-reference/payments/checkout-status (GET /checkout-sessions/{id}/status/)
//   - https://docs.saspay.me/api-reference/payments/verify (GET /payments/{payment_id}/verify/)
//   - https://docs.saspay.me/api-reference/webhooks (events, format, vérification de signature)
// Aucune source tierce n'a été utilisée.
//
// Règles de la doc officielle, appliquées ici :
// - Deux environnements, deux base URL, jamais la même clé :
//   Sandbox : https://sandbox-api.saspay.me/api/v1, clé sk_test_... (aucune transaction réelle)
//   Live    : https://api.saspay.me/api/v1, clé sk_live_... (transactions réelles)
// - Authentification : header `Authorization: Bearer <clé secrète>`, UNIQUEMENT côté serveur.
//   La clé secrète donne accès complet au compte marchand : ne jamais l'exposer au navigateur.
// - Checkout : POST /checkout-sessions/ — champs requis : amount (string décimal,
//   ex. "5900.00"), currency, customer_email, customer_name. Optionnels utilisés ici :
//   description, country (ISO2, "BJ" = Bénin, présélectionne le pays), return_url, metadata.
//   Le header `Idempotency-Key` N'EST PAS pris en charge sur cet endpoint : un double
//   appel crée deux sessions distinctes (sans conséquence financière : une session ne
//   débite rien tant qu'elle n'est pas payée).
// - La clé API doit avoir le scope PAYIN ou BOTH, sinon 403.
// - Vérification : GET /checkout-sessions/{id}/status/ renvoie { status, transaction_id,
//   transaction_status, transaction_reference } et revérifie l'état réel côté gateway.
//   GET /payments/{payment_id}/verify/ renvoie la transaction (status SUCCESS, montants).
// - Webhooks : enveloppe { event, data }. Event utile ici : "transaction.success".
//   Signature : headers X-Webhook-Signature (hex HMAC-SHA256, minuscules),
//   X-Webhook-Timestamp (unix, secondes), X-Webhook-Event. Chaîne signée :
//   `${timestamp}.${corps brut}` avec le signing_secret. Rejeter si l'horodatage
//   s'écarte de plus de 5 minutes. Vérifier sur le corps BRUT reçu, jamais sur une
//   re-sérialisation. Créer / modifier un webhook se fait uniquement depuis le tableau
//   de bord SasPay, jamais par API.
// - IMPORTANT (doc webhooks) : le payload `transaction.success` documenté ne contient
//   NI metadata NI id de session de checkout (seulement id / reference / montants /
//   country / network / msisdn). Le webhook seul ne permet donc PAS d'identifier
//   quel utilisateur Klipiz a payé quoi. On stocke donc chaque session en base
//   (table Payment) et le webhook réconcilie en interrogeant l'API SasPay pour
//   chaque paiement en attente (GET .../status/ puis GET .../verify/).
// - Enveloppe des réponses : la doc d'introduction indique { success, data, code }.
//   Le code accepte les deux formes (avec ou sans enveloppe `data`).
//
// Aucun paiement réel n'est effectué par ce module tant que SASPAY_ENVIRONMENT
// reste à "sandbox" avec une clé sk_test_. Les clés viennent de l'environnement
// (SASPAY_SECRET_KEY, SASPAY_WEBHOOK_SECRET), jamais en dur.

import { createHmac, timingSafeEqual } from "crypto";
import { prisma } from "./db";
import { PLANS, PACKS, type PlanId, type PackId } from "./pricing";

export const SASPAY_SANDBOX_BASE_URL = "https://sandbox-api.saspay.me/api/v1";
export const SASPAY_LIVE_BASE_URL = "https://api.saspay.me/api/v1";

export function saspayEnvironment(): "sandbox" | "live" {
  return process.env.SASPAY_ENVIRONMENT === "live" ? "live" : "sandbox";
}

export function saspayBaseUrl(): string {
  return saspayEnvironment() === "live" ? SASPAY_LIVE_BASE_URL : SASPAY_SANDBOX_BASE_URL;
}

export function saspaySecretKey(): string | undefined {
  return process.env.SASPAY_SECRET_KEY || undefined;
}

export function saspayConfigured(): boolean {
  return Boolean(saspaySecretKey());
}

// URL publique de l'application, utilisée pour l'URL de retour SasPay
// (return_url) et les redirections après paiement.
// CORRIGÉ (2 déc. 2026) : en production, si NEXT_PUBLIC_APP_URL n'est pas
// défini sur Vercel, on retombait sur http://localhost:3000 — SasPay
// redirigeait donc le client vers localhost après le paiement
// (ERR_CONNECTION_REFUSED). En production, le défaut est désormais
// https://klipiz.vercel.app, jamais localhost.
export function appUrl(): string {
  const env = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (env) return env.replace(/\/+$/, "");
  if (process.env.NODE_ENV === "production") return "https://klipiz.vercel.app";
  return "http://localhost:3000";
}

function assertKeyMatchesEnvironment() {
  const key = saspaySecretKey();
  if (!key) throw new Error("SasPay non configuré : renseignez SASPAY_SECRET_KEY.");
  // Doc officielle : sandbox = sk_test_..., live = sk_live_..., jamais la même clé.
  if (saspayEnvironment() === "sandbox" && key.startsWith("sk_live_")) {
    throw new Error("Clé SasPay live (sk_live_...) utilisée en sandbox : utilisez une clé sk_test_... ou passez SASPAY_ENVIRONMENT=live.");
  }
  if (saspayEnvironment() === "live" && key.startsWith("sk_test_")) {
    throw new Error("Clé SasPay test (sk_test_...) utilisée en production : utilisez une clé sk_live_....");
  }
}

// Déballe l'enveloppe { success, data, code } si elle est présente,
// sinon renvoie le JSON tel quel (exemples OpenAPI sans enveloppe).
function unwrap<T>(json: any): T {
  if (json && typeof json === "object" && "data" in json && json.data !== undefined) return json.data as T;
  return json as T;
}

async function saspayRequest<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  assertKeyMatchesEnvironment();
  // CORRIGÉ (2 déc. 2026) : délai de 15 s sur chaque appel SasPay.
  // Avant, un appel bloqué pouvait attendre indéfiniment et figer la
  // requête (checkout, confirmation, webhook).
  const res = await fetch(`${saspayBaseUrl()}${path}`, {
    method: options.method ?? "GET",
    headers: {
      Authorization: `Bearer ${saspaySecretKey()}`,
      "Content-Type": "application/json",
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const json: any = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = json?.error?.message || json?.message || `Erreur SasPay (${res.status})`;
    throw new Error(msg);
  }
  return unwrap<T>(json);
}

export type CheckoutItem = {
  kind: "plan" | "pack";
  ref: string;
  amountFcfa: number;
  description: string;
};

export type SasPaySession = {
  id: string;
  checkout_url: string;
  status: string;
  amount: string;
  currency: string;
};

export type SasPaySessionStatus = {
  id: string;
  slug?: string;
  status: "PENDING" | "PAID" | "EXPIRED" | "CANCELLED" | string;
  transaction_id: string | null;
  transaction_status: string | null;
  transaction_reference: string | null;
};

export type SasPayPaymentVerification = {
  id: string;
  status: string;
  requested_amount: string;
  currency: string;
  reference?: string;
};

/**
 * Crée une session de checkout hébergé SasPay et enregistre le paiement
 * en base (statut PENDING) AVANT de renvoyer l'URL au client.
 * Ne crédite rien : le crédit n'a lieu qu'après vérification serveur
 * (voir verifyAndFulfill()).
 */
export async function createCheckoutSession(req: {
  userId: string;
  email: string;
  item: CheckoutItem;
  returnUrl: string;
}): Promise<{ checkoutUrl: string; sessionId: string; paymentId: string }> {
  if (!saspayConfigured()) {
    throw new Error(
      "Paiement SasPay non configuré : créez un compte sur saspay.me, renseignez SASPAY_SECRET_KEY (sk_test_... en sandbox) et SASPAY_WEBHOOK_SECRET.",
    );
  }
  const { item } = req;
  if (item.amountFcfa <= 0) throw new Error("Montant invalide.");

  // 1. Enregistrer l'achat en PENDING (référence interne dans metadata).
  const payment = await prisma.payment.create({
    data: {
      userId: req.userId,
      kind: item.kind,
      ref: item.ref,
      amountFcfa: item.amountFcfa,
      currency: "XOF",
      status: "PENDING",
    },
  });

  try {
    // 2. Créer la session chez SasPay (doc : POST /checkout-sessions/).
    // Champs requis : amount, currency, customer_email, customer_name.
    const session = await saspayRequest<SasPaySession>("/checkout-sessions/", {
      method: "POST",
      body: {
        amount: `${item.amountFcfa}.00`,
        currency: "XOF",
        description: item.description,
        country: "BJ",
        customer_email: req.email,
        customer_name: req.email.split("@")[0] || "Client Klipiz",
        return_url: req.returnUrl,
        metadata: { klipiz_user_id: req.userId, kind: item.kind, ref: item.ref, klipiz_payment_id: payment.id },
      },
    });
    if (!session?.id || !session?.checkout_url) {
      throw new Error("Réponse SasPay incomplète : pas de checkout_url.");
    }
    await prisma.payment.update({
      where: { id: payment.id },
      data: { saspaySessionId: session.id },
    });
    return { checkoutUrl: session.checkout_url, sessionId: session.id, paymentId: payment.id };
  } catch (e) {
    await prisma.payment.update({
      where: { id: payment.id },
      data: { status: "FAILED" },
    }).catch(() => undefined);
    throw e;
  }
}

/** Statut d'une session, revérifié côté gateway (doc officielle). */
export async function getCheckoutSessionStatus(sessionId: string): Promise<SasPaySessionStatus> {
  return saspayRequest<SasPaySessionStatus>(`/checkout-sessions/${sessionId}/status/`);
}

/** Vérification d'un paiement par son id de transaction (doc officielle). */
export async function verifyPayment(paymentId: string): Promise<SasPayPaymentVerification> {
  return saspayRequest<SasPayPaymentVerification>(`/payments/${paymentId}/verify/`);
}

/**
 * Crédite l'utilisateur pour un paiement, UNE SEULE FOIS.
 * Le passage PENDING -> PAID est atomique (updateMany conditionnel) :
 * si le paiement est déjà PAID, rien n'est recrédité.
 */
export async function fulfillPayment(paymentId: string): Promise<boolean> {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment || payment.status === "PAID") return false;

  // CORRIGÉ : on valide l'offre AVANT de marquer le paiement PAID.
  // Avant, un plan/pack inconnu marquait le paiement PAID puis levait
  // une erreur : le client avait payé sans être crédité, et un nouvel
  // essai ne recréditait plus rien (déjà PAID).
  const plan = payment.kind === "plan" ? PLANS[payment.ref as PlanId] : null;
  const pack = payment.kind === "pack" ? PACKS[payment.ref as PackId] : null;
  if (payment.kind === "plan" && (!plan || plan.id === "free")) {
    throw new Error(`Plan inconnu dans le paiement ${paymentId}.`);
  }
  if (payment.kind === "pack" && !pack) {
    throw new Error(`Pack inconnu dans le paiement ${paymentId}.`);
  }

  // Passage PENDING -> PAID et crédit dans la même transaction : si le
  // crédit échoue, le paiement reste PENDING et pourra être réessayé.
  return prisma.$transaction(async (tx) => {
    const claimed = await tx.payment.updateMany({
      where: { id: paymentId, status: "PENDING" },
      data: { status: "PAID", paidAt: new Date() },
    });
    if (claimed.count === 0) return false; // déjà traité par un autre appel
    if (plan) {
      await tx.user.update({
        where: { id: payment.userId },
        data: { plan: plan.id, creditsMonthly: plan.credits, creditsResetAt: new Date() },
      });
    } else if (pack) {
      await tx.user.update({
        where: { id: payment.userId },
        data: { creditsPurchased: { increment: pack.credits } },
      });
    }
    return true;
  });
}

/**
 * Vérifie un paiement côté SasPay puis le crédite si le paiement est réel.
 * Étapes (doc officielle) :
 *  1. GET /checkout-sessions/{id}/status/ -> PAID + transaction_status SUCCESS
 *  2. GET /payments/{transaction_id}/verify/ -> status SUCCESS,
 *     requested_amount et currency identiques à l'achat enregistré.
 * Ne fait JAMAIS confiance à une réponse du navigateur ou à un webhook seul.
 */
export async function verifyAndFulfill(sessionId: string): Promise<{
  paid: boolean;
  status: string;
  paymentId?: string;
}> {
  const payment = await prisma.payment.findUnique({ where: { saspaySessionId: sessionId } });
  if (!payment) return { paid: false, status: "NOT_FOUND" };
  if (payment.status === "PAID") return { paid: true, status: "PAID", paymentId: payment.id };

  const sessionStatus = await getCheckoutSessionStatus(sessionId);
  if (sessionStatus.status !== "PAID" || sessionStatus.transaction_status !== "SUCCESS" || !sessionStatus.transaction_id) {
    if (sessionStatus.status === "EXPIRED" || sessionStatus.status === "CANCELLED") {
      await prisma.payment.updateMany({
        where: { id: payment.id, status: "PENDING" },
        data: { status: sessionStatus.status },
      });
    }
    return { paid: false, status: sessionStatus.status, paymentId: payment.id };
  }

  const verification = await verifyPayment(sessionStatus.transaction_id);
  if (
    verification.status !== "SUCCESS" ||
    Number(verification.requested_amount) !== payment.amountFcfa ||
    verification.currency !== payment.currency
  ) {
    // CORRIGÉ (2 déc. 2026) : un MISMATCH persistant ne doit pas laisser
    // le paiement PENDING indéfiniment sans issue. Le paiement est
    // marqué en échec explicite (FAILED) : l'utilisateur voit un message
    // clair (« paiement non abouti ») et peut réessayer ou contacter le
    // support, au lieu d'attendre un crédit qui n'arrivera jamais.
    // Le détail est consigné côté serveur pour l'enquête.
    console.error(
      `SasPay MISMATCH pour le paiement ${payment.id} (session ${sessionId}) : ` +
        `vérification status=${verification.status}, montant=${verification.requested_amount} ${verification.currency}, ` +
        `attendu=${payment.amountFcfa} ${payment.currency}. Paiement marqué FAILED.`,
    );
    await prisma.payment.updateMany({
      where: { id: payment.id, status: "PENDING" },
      data: { status: "FAILED" },
    });
    return { paid: false, status: "MISMATCH", paymentId: payment.id };
  }

  await prisma.payment.update({
    where: { id: payment.id },
    data: { saspayTransactionId: sessionStatus.transaction_id },
  });
  const credited = await fulfillPayment(payment.id);
  return { paid: credited, status: "PAID", paymentId: payment.id };
}

/**
 * Marque en échec explicite (EXPIRED) les paiements en attente qui ne
 * peuvent plus aboutir (2 déc. 2026) : un paiement PENDING ne doit pas
 * rester indéfiniment sans issue.
 *  - PENDING de plus de 24 h : la session de checkout est expirée côté
 *    SasPay, le paiement ne sera plus jamais confirmé.
 *  - PENDING sans id de session (orphelin : la session n'a jamais été
 *    créée ou son id n'a jamais été enregistré) de plus de 1 h : il ne
 *    pourra jamais être vérifié, puisqu'il n'a pas de session à vérifier.
 * Retourne le nombre de paiements expirés. Appelé par la route de
 * confirmation (retour navigateur) et par le webhook, avant toute
 * réconciliation.
 */
export async function expireStalePendingPayments(userId?: string): Promise<number> {
  const now = Date.now();
  const old = await prisma.payment.updateMany({
    where: {
      status: "PENDING",
      createdAt: { lt: new Date(now - 24 * 60 * 60 * 1000) },
      ...(userId ? { userId } : {}),
    },
    data: { status: "EXPIRED" },
  });
  const orphan = await prisma.payment.updateMany({
    where: {
      status: "PENDING",
      saspaySessionId: null,
      createdAt: { lt: new Date(now - 60 * 60 * 1000) },
      ...(userId ? { userId } : {}),
    },
    data: { status: "EXPIRED" },
  });
  return old.count + orphan.count;
}

/**
 * Réconcilie tous les paiements en attente (utilisé par le webhook, dont le
 * payload ne contient pas l'id de session — voir l'en-tête de ce fichier).
 */
export async function reconcilePendingPayments(userId?: string): Promise<{ checked: number; paid: number }> {
  const pending = await prisma.payment.findMany({
    where: { status: "PENDING", saspaySessionId: { not: null }, ...(userId ? { userId } : {}) },
    orderBy: { createdAt: "asc" },
  });
  let paid = 0;
  for (const p of pending) {
    try {
      const r = await verifyAndFulfill(p.saspaySessionId!);
      if (r.paid) paid += 1;
    } catch (e) {
      console.error(`SasPay: réconciliation impossible pour ${p.id}`, e);
    }
  }
  return { checked: pending.length, paid };
}

// --- Webhook : vérification de signature (doc officielle) ---
// Headers : X-Webhook-Signature (hex HMAC-SHA256, minuscules),
// X-Webhook-Timestamp (unix, secondes), X-Webhook-Event.
// Chaîne signée : `${timestamp}.${corps brut}` avec le signing_secret.
// Rejeter si l'horodatage s'écarte de plus de 5 minutes.
export function verifyWebhookSignature(rawBody: string, signature: string | null, timestamp: string | null): boolean {
  const secret = process.env.SASPAY_WEBHOOK_SECRET;
  if (!secret || !signature || !timestamp) return false;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > 5 * 60) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
  try {
    // Signature comparée en minuscules (la doc annonce du hex minuscule,
    // mais certains envois arrivent en majuscules : on ne rejette pas pour ça).
    return timingSafeEqual(
      Buffer.from(expected, "utf8"),
      Buffer.from(signature.trim().toLowerCase(), "utf8"),
    );
  } catch {
    return false;
  }
}

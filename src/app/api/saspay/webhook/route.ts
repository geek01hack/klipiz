import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/db";
import {
  reconcilePendingPayments,
  expireStalePendingPayments,
  verifyAndFulfill,
  verifyWebhookSignature,
} from "../../../../lib/saspay";

// POST /api/saspay/webhook — webhook SasPay (à déclarer dans le tableau
// de bord SasPay, avec l'event "transaction.success").
// Sécurité, selon la doc officielle SasPay :
//  1. Vérifier la signature HMAC-SHA256 sur le corps BRUT + l'âge (< 5 min).
//     Sans SASPAY_WEBHOOK_SECRET configuré, on refuse (aucun crédit aveugle).
//  2. Ne JAMAIS créditer sur la seule foi du webhook : le payload
//     `transaction.success` ne contient ni metadata ni id de session.
//     On réconcilie donc les paiements en attente en interrogeant l'API
//     SasPay (statut de session + vérification de la transaction).
export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-webhook-signature");
  const timestamp = req.headers.get("x-webhook-timestamp");
  const event = req.headers.get("x-webhook-event");

  if (!process.env.SASPAY_WEBHOOK_SECRET) {
    console.error("SasPay webhook reçu sans SASPAY_WEBHOOK_SECRET configuré : ignoré.");
    return NextResponse.json({ error: "Webhook non configuré." }, { status: 500 });
  }
  if (!verifyWebhookSignature(rawBody, signature, timestamp)) {
    return NextResponse.json({ error: "Signature webhook invalide." }, { status: 401 });
  }

  let payload: any = {};
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Corps webhook invalide." }, { status: 400 });
  }

  // Event de test manuel depuis le tableau de bord : rien à faire.
  if (payload.event === "webhook.test" || event === "webhook.test") {
    return NextResponse.json({ ok: true, test: true });
  }

  try {
    if (payload.event === "transaction.success" || event === "transaction.success") {
      const txId = payload?.data?.id as string | undefined;
      if (txId) {
        // Si la transaction est déjà liée à un paiement, vérifier celui-là.
        const linked = await prisma.payment.findFirst({
          where: { saspayTransactionId: txId },
        });
        if (linked?.saspaySessionId) {
          await verifyAndFulfill(linked.saspaySessionId);
        }
      }
      // Réconciliation des paiements en attente via l'API SasPay.
      // D'abord, on expire les PENDING trop anciens (sinon ils restent
      // en attente indéfiniment sans issue).
      await expireStalePendingPayments();
      const result = await reconcilePendingPayments();
      return NextResponse.json({ ok: true, ...result });
    }
    // Autre event (transaction.failed, etc.) : rien à créditer.
    return NextResponse.json({ ok: true, ignored: payload.event ?? event ?? null });
  } catch (e) {
    console.error("SasPay webhook : réconciliation impossible", e);
    return NextResponse.json({ error: "Réconciliation impossible." }, { status: 500 });
  }
}

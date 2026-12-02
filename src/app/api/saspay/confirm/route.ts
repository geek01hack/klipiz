import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/db";
import { getCurrentUser } from "../../../../lib/auth";
import {
  reconcilePendingPayments,
  expireStalePendingPayments,
  appUrl,
} from "../../../../lib/saspay";

// GET /api/saspay/confirm — URL de retour après paiement sur la page
// hébergée SasPay (return_url de la session de checkout).
// Ne fait confiance à RIEN dans le navigateur : on vérifie côté SasPay
// (statut de session + vérification de la transaction) et on ne crédite
// que si le paiement est confirmé. Puis on redirige vers /compte.
// CORRIGÉ : on réconcilie TOUS les paiements en attente de l'utilisateur,
// pas seulement le plus récent — un double clic créait deux sessions
// PENDING, et la plus récente pouvait être vérifiée à la place de celle
// qui venait d'être payée.
// CORRIGÉ (2 déc. 2026) : « aucun paiement en attente » ne veut plus
// dire « paiement non vérifié ». Le webhook a pu créditer le paiement
// AVANT le retour du navigateur : dans ce cas, on renvoie « success »
// (déjà payé), pas « none ». « none » ne reste que pour le cas où il
// n'y a vraiment rien : ni paiement en attente, ni paiement récent
// déjà confirmé.
export async function GET() {
  const user = await getCurrentUser();
  const url = appUrl();
  if (!user) return NextResponse.redirect(`${url}/login`);

  // Les paiements en attente trop anciens ne peuvent plus aboutir :
  // on les marque en échec explicite (EXPIRED) au lieu de les laisser
  // PENDING indéfiniment — y compris les orphelins sans session id.
  await expireStalePendingPayments(user.id);

  const pending = await prisma.payment.findMany({
    where: { userId: user.id, status: "PENDING", saspaySessionId: { not: null } },
    orderBy: { createdAt: "desc" },
  });
  if (pending.length === 0) {
    // Déjà payé (webhook) ? Un paiement PAID récent (moins de 24 h)
    // prouve que le retour vient d'un paiement confirmé.
    const recentPaid = await prisma.payment.findFirst({
      where: {
        userId: user.id,
        status: "PAID",
        paidAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
      orderBy: { paidAt: "desc" },
    });
    if (recentPaid) {
      return NextResponse.redirect(`${url}/compte?payment=success`);
    }
    return NextResponse.redirect(`${url}/compte?payment=none`);
  }

  try {
    const result = await reconcilePendingPayments(user.id);
    if (result.paid > 0) return NextResponse.redirect(`${url}/compte?payment=success`);
    const stillPending = await prisma.payment.count({
      where: { userId: user.id, status: "PENDING" },
    });
    if (stillPending > 0) {
      return NextResponse.redirect(`${url}/compte?payment=pending`);
    }
    return NextResponse.redirect(`${url}/compte?payment=failed`);
  } catch (e) {
    console.error("SasPay confirm :", e);
    return NextResponse.redirect(`${url}/compte?payment=error`);
  }
}

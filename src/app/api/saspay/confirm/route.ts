import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/db";
import { getCurrentUser } from "../../../../lib/auth";
import { reconcilePendingPayments } from "../../../../lib/saspay";

// GET /api/saspay/confirm — URL de retour après paiement sur la page
// hébergée SasPay (return_url de la session de checkout).
// Ne fait confiance à RIEN dans le navigateur : on vérifie côté SasPay
// (statut de session + vérification de la transaction) et on ne crédite
// que si le paiement est confirmé. Puis on redirige vers /compte.
// CORRIGÉ : on réconcilie TOUS les paiements en attente de l'utilisateur,
// pas seulement le plus récent — un double clic créait deux sessions
// PENDING, et la plus récente pouvait être vérifiée à la place de celle
// qui venait d'être payée.
export async function GET() {
  const user = await getCurrentUser();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  if (!user) return NextResponse.redirect(`${appUrl}/login`);

  const pending = await prisma.payment.findMany({
    where: { userId: user.id, status: "PENDING", saspaySessionId: { not: null } },
    orderBy: { createdAt: "desc" },
  });
  if (pending.length === 0) {
    return NextResponse.redirect(`${appUrl}/compte?payment=none`);
  }

  try {
    const result = await reconcilePendingPayments(user.id);
    if (result.paid > 0) return NextResponse.redirect(`${appUrl}/compte?payment=success`);
    const stillPending = await prisma.payment.count({
      where: { userId: user.id, status: "PENDING" },
    });
    if (stillPending > 0) {
      return NextResponse.redirect(`${appUrl}/compte?payment=pending`);
    }
    return NextResponse.redirect(`${appUrl}/compte?payment=failed`);
  } catch (e) {
    console.error("SasPay confirm :", e);
    return NextResponse.redirect(`${appUrl}/compte?payment=error`);
  }
}

import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/db";
import { getCurrentUser } from "../../../../lib/auth";
import { verifyAndFulfill } from "../../../../lib/saspay";

// GET /api/saspay/confirm — URL de retour après paiement sur la page
// hébergée SasPay (return_url de la session de checkout).
// Ne fait confiance à RIEN dans le navigateur : retrouve le paiement en
// attente le plus récent de l'utilisateur connecté, le vérifie côté
// SasPay (statut de session + vérification de la transaction) et ne
// crédite que si le paiement est confirmé. Puis redirige vers /compte.
export async function GET() {
  const user = await getCurrentUser();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  if (!user) return NextResponse.redirect(`${appUrl}/login`);

  const pending = await prisma.payment.findFirst({
    where: { userId: user.id, status: "PENDING", saspaySessionId: { not: null } },
    orderBy: { createdAt: "desc" },
  });
  if (!pending?.saspaySessionId) {
    return NextResponse.redirect(`${appUrl}/compte?payment=none`);
  }

  try {
    const result = await verifyAndFulfill(pending.saspaySessionId);
    if (result.paid) return NextResponse.redirect(`${appUrl}/compte?payment=success`);
    if (result.status === "PENDING") {
      return NextResponse.redirect(`${appUrl}/compte?payment=pending`);
    }
    return NextResponse.redirect(`${appUrl}/compte?payment=failed`);
  } catch (e) {
    console.error("SasPay confirm :", e);
    return NextResponse.redirect(`${appUrl}/compte?payment=error`);
  }
}

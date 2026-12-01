import { NextResponse } from "next/server";
import { prisma } from "../../../lib/db";
import { getCurrentUser, refreshMonthlyCredits, totalCredits } from "../../../lib/auth";
import { PLANS, PACKS, type PlanId, type PackId } from "../../../lib/pricing";
import { fedapayConfigured } from "../../../lib/fedapay";

// GET : solde du compte connecté.
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Connecte-toi d'abord." }, { status: 401 });
  const fresh = (await refreshMonthlyCredits(user.id)) ?? user;
  return NextResponse.json({
    plan: fresh.plan,
    creditsMonthly: fresh.creditsMonthly,
    creditsPurchased: fresh.creditsPurchased,
    totalCredits: totalCredits(fresh),
    fedapayConfigured: fedapayConfigured(),
  });
}

// POST : activer un plan ou un pack.
// SANS paiement réel branché, cela ne fait rien d'autre que renvoyer
// le statut FedaPay. En développement seulement, avec DEMO_MODE=true,
// l'activation est simulée et clairement marquée « démo » dans la réponse.
// En production, DEMO_MODE doit rester vide : la route renvoie alors
// { needsPayment: true } et le client redirige vers le checkout FedaPay.
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Connecte-toi d'abord." }, { status: 401 });
  try {
    const body = await req.json();
    const kind = body.kind === "pack" ? "pack" : "plan";
    if (process.env.DEMO_MODE !== "true") {
      return NextResponse.json({
        needsPayment: true,
        message:
          "Paiement non branché : FedaPay est en placeholder (voir src/lib/fedapay.ts). En production, cette route crée un checkout FedaPay et ne crédite qu'après confirmation du webhook.",
      });
    }
    if (kind === "plan") {
      const plan = PLANS[body.ref as PlanId];
      if (!plan || plan.id === "free") {
        return NextResponse.json({ error: "Plan invalide." }, { status: 400 });
      }
      await prisma.user.update({
        where: { id: user.id },
        data: { plan: plan.id, creditsMonthly: plan.credits, creditsResetAt: new Date() },
      });
      return NextResponse.json({ ok: true, demo: true, message: `Plan ${plan.name} activé (démo, sans paiement).` });
    }
    const pack = PACKS[body.ref as PackId];
    if (!pack) return NextResponse.json({ error: "Pack invalide." }, { status: 400 });
    await prisma.user.update({
      where: { id: user.id },
      data: { creditsPurchased: { increment: pack.credits } },
    });
    return NextResponse.json({ ok: true, demo: true, message: `Pack ${pack.name} ajouté (démo, sans paiement). Crédits achetés n'expirent jamais.` });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Activation impossible pour le moment." }, { status: 500 });
  }
}

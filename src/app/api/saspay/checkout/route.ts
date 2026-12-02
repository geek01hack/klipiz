import { NextResponse } from "next/server";
import { getCurrentUser } from "../../../../lib/auth";
import { createCheckoutSession, saspayConfigured, saspayEnvironment, appUrl } from "../../../../lib/saspay";
import { PLANS, PACKS } from "../../../../lib/pricing";

// POST /api/saspay/checkout — crée une session de checkout hébergé SasPay.
// Ne crédite rien : le crédit n'a lieu qu'après vérification serveur
// (GET /api/saspay/confirm ou webhook /api/saspay/webhook).
// Sans clé SasPay configurée, renvoie une erreur claire (501).
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Connecte-toi d'abord." }, { status: 401 });
  if (!saspayConfigured()) {
    console.error("[saspay/checkout] paiement non configuré (voir src/lib/saspay.ts).");
    return NextResponse.json(
      {
        error: "Le paiement n'est pas disponible pour le moment. Contacte-nous.",
      },
      { status: 501 },
    );
  }
  try {
    const body = await req.json();
    const kind = body.kind === "pack" ? "pack" : "plan";
    const item =
      kind === "pack" ? PACKS[body.ref as keyof typeof PACKS] : PLANS[body.ref as keyof typeof PLANS];
    if (!item || (kind === "plan" && item.id === "free")) {
      return NextResponse.json({ error: "Offre invalide." }, { status: 400 });
    }
    const result = await createCheckoutSession({
      userId: user.id,
      email: user.email,
      item: { kind, ref: String(body.ref), amountFcfa: item.priceFcfa, description: `Klipiz — ${item.name}` },
      // L'id de session SasPay n'est connu qu'après création : l'URL de retour
      // ne contient pas l'id. La confirmation retrouve le paiement en attente
      // le plus récent de l'utilisateur et le vérifie côté SasPay.
      // appUrl() vaut https://klipiz.vercel.app en production, jamais localhost.
      returnUrl: `${appUrl()}/api/saspay/confirm`,
    });
    return NextResponse.json({ ...result, environment: saspayEnvironment() });
  } catch (e: any) {
    console.error("[saspay/checkout] échec :", e?.message || e);
    return NextResponse.json({ error: "Paiement indisponible pour le moment." }, { status: 500 });
  }
}

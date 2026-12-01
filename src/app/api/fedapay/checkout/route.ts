import { NextResponse } from "next/server";
import { getCurrentUser } from "../../../../lib/auth";
import { createCheckout, fedapayConfigured } from "../../../../lib/fedapay";
import { PLANS, PACKS } from "../../../../lib/pricing";

// POST /api/fedapay/checkout — PLACEHOLDER, À BRANCHER.
// Tant que FedaPay n'est pas configuré, renvoie une erreur claire
// au lieu d'inventer un paiement.
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Connecte-toi d'abord." }, { status: 401 });
  if (!fedapayConfigured()) {
    return NextResponse.json(
      {
        error:
          "Paiement FedaPay non branché. Voir src/lib/fedapay.ts et .env.example : créez un compte marchand FedaPay, renseignez FEDAPAY_API_KEY et FEDAPAY_PUBLIC_KEY, puis implémentez createCheckout().",
      },
      { status: 501 },
    );
  }
  try {
    const body = await req.json();
    const item =
      body.kind === "pack" ? PACKS[body.ref as keyof typeof PACKS] : PLANS[body.ref as keyof typeof PLANS];
    if (!item) return NextResponse.json({ error: "Offre invalide." }, { status: 400 });
    const result = await createCheckout({
      userId: user.id,
      kind: body.kind === "pack" ? "pack" : "plan",
      ref: String(body.ref),
      amountFcfa: item.priceFcfa,
      description: `Klipiz — ${item.name}`,
    });
    return NextResponse.json(result);
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Checkout impossible." }, { status: 500 });
  }
}

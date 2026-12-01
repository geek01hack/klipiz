import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/db";
import { createSession, hashPassword, normalizeEmail } from "../../../../lib/auth";
import { FREE_CREDITS } from "../../../../lib/pricing";

export async function POST(req: Request) {
  try {
    const { email, password } = await req.json();
    const cleanEmail = normalizeEmail(email);
    if (!cleanEmail) {
      return NextResponse.json({ error: "Email invalide : vérifie l'adresse saisie." }, { status: 400 });
    }
    if (!password || String(password).length < 8) {
      return NextResponse.json({ error: "Mot de passe (8 caractères minimum) requis." }, { status: 400 });
    }
    const existing = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (existing) {
      // Compte déjà créé via Google : on l'explique au lieu de renvoyer
      // une erreur générique.
      if (!existing.passwordHash) {
        return NextResponse.json(
          { error: "Un compte existe déjà avec cet email, créé avec Google. Connecte-toi avec Google." },
          { status: 400 },
        );
      }
      return NextResponse.json({ error: "Un compte existe déjà avec cet email." }, { status: 400 });
    }
    const user = await prisma.user.create({
      data: {
        email: cleanEmail,
        passwordHash: await hashPassword(String(password)),
        plan: "free",
        creditsMonthly: FREE_CREDITS,
        creditsPurchased: 0,
        creditsResetAt: new Date(),
      },
    });
    await createSession(user.id);
    return NextResponse.json({ ok: true, credits: FREE_CREDITS });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Inscription impossible pour le moment." }, { status: 500 });
  }
}

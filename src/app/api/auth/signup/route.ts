import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/db";
import { createSession, hashPassword, normalizeEmail } from "../../../../lib/auth";
import { FREE_CREDITS } from "../../../../lib/pricing";
import { checkRateLimit, getClientIp, rateLimitResponse } from "../../../../lib/rateLimit";
import { sendVerificationEmail } from "../../../../lib/email";
import { createEmailVerificationToken } from "../../../../lib/tokens";

export async function POST(req: Request) {
  try {
    // Limite : 5 inscriptions / heure par IP.
    const ipLimit = checkRateLimit(`signup:${getClientIp(req)}`, 5, 60 * 60 * 1000);
    if (!ipLimit.allowed) return rateLimitResponse(ipLimit.retryAfterSeconds);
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
    // E-mail de vérification (lien valable 24 h). Si l'envoi n'est pas
    // configuré (pas de RESEND_API_KEY), on logue côté serveur et
    // l'inscription réussit quand même — la vérification ne bloque pas
    // l'accès, elle est proposée dans /compte.
    try {
      const token = await createEmailVerificationToken(user.id);
      await sendVerificationEmail(cleanEmail, token);
    } catch (e) {
      console.error("Inscription : e-mail de vérification impossible", e);
    }
    return NextResponse.json({ ok: true, credits: FREE_CREDITS });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Inscription impossible pour le moment." }, { status: 500 });
  }
}

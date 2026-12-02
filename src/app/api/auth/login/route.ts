import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/db";
import { createSession, normalizeEmail, verifyPassword } from "../../../../lib/auth";
import { checkRateLimit, getClientIp, rateLimitResponse } from "../../../../lib/rateLimit";

export async function POST(req: Request) {
  try {
    const { email, password } = await req.json();
    const cleanEmail = normalizeEmail(email);
    if (!cleanEmail || !password) {
      return NextResponse.json({ error: "Email et mot de passe requis." }, { status: 400 });
    }
    // Limite : 10 tentatives / 15 min par e-mail + IP. Le compteur
    // tourne même si l'e-mail n'existe pas : on ne révèle pas si un
    // compte existe.
    const limit = checkRateLimit(`login:${getClientIp(req)}:${cleanEmail}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) return rateLimitResponse(limit.retryAfterSeconds);
    const user = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (!user) {
      return NextResponse.json({ error: "Email ou mot de passe incorrect." }, { status: 401 });
    }
    // Compte créé avec Google : il n'a pas de mot de passe.
    if (!user.passwordHash) {
      return NextResponse.json(
        { error: "Ce compte a été créé avec Google. Connecte-toi avec le bouton « Continuer avec Google »." },
        { status: 401 },
      );
    }
    if (!(await verifyPassword(String(password), user.passwordHash))) {
      return NextResponse.json({ error: "Email ou mot de passe incorrect." }, { status: 401 });
    }
    await createSession(user.id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Connexion impossible pour le moment." }, { status: 500 });
  }
}

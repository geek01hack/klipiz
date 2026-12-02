import { NextResponse } from "next/server";
import { getCurrentUser } from "../../../../lib/auth";
import { sendVerificationEmail, userMessageForEmailError } from "../../../../lib/email";
import { checkRateLimit, rateLimitResponse } from "../../../../lib/rateLimit";
import { createEmailVerificationToken } from "../../../../lib/tokens";

// POST /api/auth/resend-verification — renvoie l'e-mail de vérification.
// Compte connecté requis. Limite : 5 envois / heure par compte.
export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Connecte-toi d'abord." }, { status: 401 });
    const limit = checkRateLimit(`resend-verification:${user.id}`, 5, 60 * 60 * 1000);
    if (!limit.allowed) return rateLimitResponse(limit.retryAfterSeconds);
    if (user.emailVerifiedAt) {
      return NextResponse.json({ ok: true, message: "Ton e-mail est déjà vérifié." });
    }
    const token = await createEmailVerificationToken(user.id);
    const result = await sendVerificationEmail(user.email, token);
    if (result.skipped) {
      // Envoi non configuré (pas de RESEND_API_KEY) : on le dit
      // honnêtement au lieu de faire croire que l'e-mail est parti.
      return NextResponse.json({
        ok: false,
        error: "L'envoi d'e-mails n'est pas encore configuré. Contacte le support.",
      });
    }
    if (!result.sent) {
      // Message précis selon la cause réelle (clé invalide, domaine non
      // vérifié, limite atteinte…) ; l'erreur exacte de Resend est dans
      // le journal /admin-stats, pas à l'écran.
      return NextResponse.json({ ok: false, error: userMessageForEmailError(result.error) });
    }
    return NextResponse.json({ ok: true, message: "E-mail de vérification envoyé. Vérifie ta boîte de réception (et les spams)." });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Envoi impossible pour le moment." }, { status: 500 });
  }
}

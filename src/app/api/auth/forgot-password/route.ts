import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/db";
import { normalizeEmail } from "../../../../lib/auth";
import { sendPasswordResetEmail } from "../../../../lib/email";
import { checkRateLimit, rateLimitResponse } from "../../../../lib/rateLimit";
import { createPasswordResetToken } from "../../../../lib/tokens";

// POST /api/auth/forgot-password { email }
// La réponse est TOUJOURS la même, que l'adresse existe ou non : on ne
// révèle jamais si un compte existe avec cet e-mail. Limite : 5 / heure
// par e-mail. Un compte créé avec Google (sans mot de passe) ne reçoit
// pas d'e-mail de réinitialisation : il se connecte avec Google.
const GENERIC_MESSAGE =
  "Si un compte existe avec cet e-mail, tu vas recevoir un lien pour réinitialiser ton mot de passe (valable 1 heure). Vérifie aussi tes spams.";

export async function POST(req: Request) {
  try {
    const { email } = await req.json();
    const cleanEmail = normalizeEmail(email);
    if (!cleanEmail) {
      // Même réponse générique : on ne révèle pas que l'adresse est invalide.
      return NextResponse.json({ ok: true, message: GENERIC_MESSAGE });
    }
    const limit = checkRateLimit(`forgot-password:${cleanEmail}`, 5, 60 * 60 * 1000);
    if (!limit.allowed) return rateLimitResponse(limit.retryAfterSeconds);
    const user = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (user && user.passwordHash) {
      const token = await createPasswordResetToken(user.id);
      // L'envoi peut être désactivé (pas de RESEND_API_KEY) : on logue
      // côté serveur (voir src/lib/email.ts) et on répond pareil.
      await sendPasswordResetEmail(user.email, token);
    }
    return NextResponse.json({ ok: true, message: GENERIC_MESSAGE });
  } catch (e) {
    console.error(e);
    // Même en cas d'erreur serveur, on ne révèle rien.
    return NextResponse.json({ ok: true, message: GENERIC_MESSAGE });
  }
}

// Jetons à usage unique pour la vérification d'e-mail et la
// réinitialisation du mot de passe.
// Seul le hash SHA-256 du jeton est stocké en base, jamais le jeton en
// clair (même règle que les sessions, voir src/lib/auth.ts). Le jeton
// en clair ne part que dans le lien envoyé par e-mail.

import { createHash, randomBytes } from "crypto";
import { prisma } from "./db";

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function newToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString("hex");
  return { token, tokenHash: hashToken(token) };
}

/** Crée un jeton de vérification d'e-mail (valable 24 h). Les anciens
 *  jetons non utilisés de l'utilisateur sont supprimés. */
export async function createEmailVerificationToken(userId: string): Promise<string> {
  const { token, tokenHash } = newToken();
  await prisma.emailVerificationToken.deleteMany({ where: { userId } });
  await prisma.emailVerificationToken.create({
    data: { tokenHash, userId, expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) },
  });
  return token;
}

/** Crée un jeton de réinitialisation (valable 1 h, usage unique). */
export async function createPasswordResetToken(userId: string): Promise<string> {
  const { token, tokenHash } = newToken();
  await prisma.passwordResetToken.deleteMany({ where: { userId } });
  await prisma.passwordResetToken.create({
    data: { tokenHash, userId, expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
  });
  return token;
}

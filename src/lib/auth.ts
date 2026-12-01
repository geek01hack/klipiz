import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "crypto";
import { cookies } from "next/headers";
import { prisma } from "./db";

export const SESSION_COOKIE = "klipiz_session";
const SESSION_DAYS = 30;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string | null): Promise<boolean> {
  // Compte Google uniquement : pas de mot de passe à vérifier.
  if (!hash) return false;
  return bcrypt.compare(password, hash);
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: string): Promise<string> {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await prisma.session.create({
    data: { tokenHash: hashToken(token), userId, expiresAt },
  });
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
    secure: process.env.NODE_ENV === "production",
  });
  return token;
}

export async function getCurrentUser() {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (token) {
    const session = await prisma.session.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: true },
    });
    if (session) {
      if (session.expiresAt < new Date()) {
        // Session expirée : on la supprime au lieu de la laisser en base.
        await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
      } else {
        return session.user;
      }
    }
  }
  // Secours connexion Google : si une session NextAuth valide existe mais
  // que le cookie Klipiz est absent (ex. cookie non posé pendant le
  // callback OAuth), on retrouve le compte par email et on recrée la
  // session Klipiz. Import dynamique pour éviter un cycle avec nextauth.ts.
  try {
    const { getServerSession } = await import("next-auth");
    const { authOptions } = await import("./nextauth");
    const nextSession = await getServerSession(authOptions);
    const email = nextSession?.user?.email?.toLowerCase();
    if (email) {
      const user = await prisma.user.findUnique({ where: { email } });
      if (user) {
        await createSession(user.id).catch(() => undefined);
        return user;
      }
    }
  } catch {
    // Pas de session NextAuth : on reste déconnecté, sans erreur.
  }
  return null;
}

export async function destroySession() {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } }).catch(() => undefined);
  }
  cookies().set(SESSION_COOKIE, "", { httpOnly: true, path: "/", expires: new Date(0) });
}

/** Remet les crédits mensuels si le mois a changé. À appeler avant lecture du solde. */
export async function refreshMonthlyCredits(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return null;
  const now = new Date();
  const reset = new Date(user.creditsResetAt);
  const sameMonth = reset.getFullYear() === now.getFullYear() && reset.getMonth() === now.getMonth();
  if (sameMonth) return user;
  // CORRIGÉ : un compte gratuit ne reçoit pas de crédits mensuels, mais
  // ses 330 crédits d'essai ne doivent PAS disparaître au changement de
  // mois. Seuls les plans payants se réinitialisent.
  if (user.plan === "free") {
    return prisma.user.update({
      where: { id: userId },
      data: { creditsResetAt: now },
    });
  }
  const planCredits =
    user.plan === "pro" ? 2970 : user.plan === "createur" ? 990 : user.plan === "base" ? 330 : 0;
  return prisma.user.update({
    where: { id: userId },
    data: { creditsMonthly: planCredits, creditsResetAt: now },
  });
}

export function totalCredits(user: { creditsMonthly: number; creditsPurchased: number }): number {
  return user.creditsMonthly + user.creditsPurchased;
}

/** Email normalisé (minuscules, sans espaces) + format vérifié. */
export function normalizeEmail(raw: unknown): string | null {
  const email = String(raw ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return null;
  return email;
}

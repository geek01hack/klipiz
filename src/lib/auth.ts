import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "crypto";
import { cookies } from "next/headers";
import { prisma } from "./db";

export const SESSION_COOKIE = "klipiz_session";
const SESSION_DAYS = 30;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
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
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });
  if (!session || session.expiresAt < new Date()) return null;
  return session.user;
}

export async function destroySession() {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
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

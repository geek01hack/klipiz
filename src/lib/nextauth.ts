// Connexion Google (NextAuth v4, Google OAuth) — à côté de l'email /
// mot de passe existant, qui reste en place.
// Identifiants à créer dans Google Cloud Console (voir README, section
// « Connexion Google ») : GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET,
// NEXTAUTH_SECRET et NEXTAUTH_URL. Aucune clé en dur ici.
// Règles : un email ne crée jamais de doublon — on lie le googleId au
// compte existant, sinon on crée le compte avec les 330 crédits gratuits
// (comme une inscription normale, plan « free »).

import type { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import { prisma } from "./db";
import { FREE_CREDITS } from "./pricing";
import { createSession } from "./auth";

declare module "next-auth" {
  interface Session {
    user?: {
      id?: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }
}

export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    }),
  ],
  pages: {
    signIn: "/login",
    error: "/login",
  },
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider !== "google") return true;
      const email = (user.email ?? (profile as { email?: string } | null)?.email ?? "")
        .trim()
        .toLowerCase();
      const googleId = account.providerAccountId;
      if (!email || !googleId) return false;
      const name = user.name ?? (profile as { name?: string } | null)?.name ?? null;

      let dbUser = await prisma.user.findUnique({ where: { googleId } });
      if (!dbUser) {
        // Même email déjà inscrit par mot de passe : on lie Google, pas de doublon.
        // Google a déjà vérifié cette adresse : on marque l'e-mail vérifié.
        const byEmail = await prisma.user.findUnique({ where: { email } });
        if (byEmail) {
          dbUser = await prisma.user.update({
            where: { id: byEmail.id },
            data: { googleId, name: byEmail.name ?? name, emailVerifiedAt: byEmail.emailVerifiedAt ?? new Date() },
          });
        } else {
          dbUser = await prisma.user.create({
            data: {
              email,
              passwordHash: null,
              googleId,
              name,
              emailVerifiedAt: new Date(),
              plan: "free",
              creditsMonthly: FREE_CREDITS,
              creditsPurchased: 0,
              creditsResetAt: new Date(),
            },
          });
        }
      }
      // Crée la session Klipiz (cookie httpOnly) pour que le reste du site
      // (getCurrentUser, studio, compte) reconnaisse l'utilisateur.
      await createSession(dbUser.id).catch((e) => console.error("Google : session Klipiz impossible", e));
      return true;
    },
    async jwt({ token, user }) {
      if (user?.email) token.email = user.email;
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.email) {
        session.user.email = token.email as string;
        const dbUser = await prisma.user.findUnique({ where: { email: (token.email as string).toLowerCase() } });
        if (dbUser) session.user.id = dbUser.id;
      }
      return session;
    },
  },
};

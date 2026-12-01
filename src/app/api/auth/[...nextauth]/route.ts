// Route NextAuth (Google OAuth) : /api/auth/signin/google,
// /api/auth/callback/google, /api/auth/session, /api/auth/signout.
// Ne pas confondre avec nos routes /api/auth/login et /api/auth/signup
// (email / mot de passe), qui restent en place.
import NextAuth from "next-auth";
import { authOptions } from "../../../../lib/nextauth";

const handler = NextAuth(authOptions);
export { handler as GET, handler as POST };

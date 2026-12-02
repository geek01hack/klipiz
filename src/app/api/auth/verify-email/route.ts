import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/db";
import { hashToken } from "../../../../lib/tokens";

// POST /api/auth/verify-email { token }
// Valide le lien de vérification (24 h) et marque l'e-mail vérifié.
// Ne bloque rien : un compte non vérifié peut toujours se connecter.
export async function POST(req: Request) {
  try {
    const { token } = await req.json();
    if (!token || typeof token !== "string") {
      return NextResponse.json({ error: "Lien de vérification invalide." }, { status: 400 });
    }
    const record = await prisma.emailVerificationToken.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: true },
    });
    if (!record) {
      return NextResponse.json({ error: "Lien de vérification invalide ou déjà utilisé." }, { status: 400 });
    }
    if (record.expiresAt < new Date()) {
      await prisma.emailVerificationToken.delete({ where: { id: record.id } }).catch(() => undefined);
      return NextResponse.json(
        { error: "Lien expiré (valable 24 heures). Demande un nouvel e-mail depuis ton compte." },
        { status: 400 },
      );
    }
    await prisma.user.update({
      where: { id: record.userId },
      data: { emailVerifiedAt: new Date() },
    });
    await prisma.emailVerificationToken.deleteMany({ where: { userId: record.userId } });
    return NextResponse.json({ ok: true, email: record.user.email });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Vérification impossible pour le moment." }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/db";
import { hashPassword } from "../../../../lib/auth";
import { hashToken } from "../../../../lib/tokens";

// POST /api/auth/reset-password { token, password }
// Le jeton est valable 1 h et ne marche qu'une seule fois. Après la
// réinitialisation, toutes les sessions du compte sont supprimées :
// il faut se reconnecter partout avec le nouveau mot de passe.
export async function POST(req: Request) {
  try {
    const { token, password } = await req.json();
    if (!token || typeof token !== "string") {
      return NextResponse.json({ error: "Lien de réinitialisation invalide." }, { status: 400 });
    }
    if (!password || String(password).length < 8) {
      return NextResponse.json({ error: "Mot de passe (8 caractères minimum) requis." }, { status: 400 });
    }
    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashToken(token) },
    });
    if (!record || record.usedAt) {
      return NextResponse.json({ error: "Lien invalide ou déjà utilisé. Demande un nouveau lien depuis « Mot de passe oublié »." }, { status: 400 });
    }
    if (record.expiresAt < new Date()) {
      await prisma.passwordResetToken.delete({ where: { id: record.id } }).catch(() => undefined);
      return NextResponse.json({ error: "Lien expiré (valable 1 heure). Demande un nouveau lien depuis « Mot de passe oublié »." }, { status: 400 });
    }
    await prisma.user.update({
      where: { id: record.userId },
      data: { passwordHash: await hashPassword(String(password)) },
    });
    await prisma.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });
    await prisma.passwordResetToken.deleteMany({ where: { userId: record.userId, id: { not: record.id } } });
    // Sécurité : on déconnecte toutes les sessions existantes.
    await prisma.session.deleteMany({ where: { userId: record.userId } });
    return NextResponse.json({ ok: true, message: "Mot de passe changé. Connecte-toi avec ton nouveau mot de passe." });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Réinitialisation impossible pour le moment." }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { destroySession } from "../../../../lib/auth";

export async function POST() {
  // Même si la base est indisponible, on efface le cookie : l'utilisateur
  // doit pouvoir se déconnecter dans tous les cas.
  try {
    await destroySession();
  } catch (e) {
    console.error(e);
  }
  return NextResponse.json({ ok: true });
}

// POST /api/error-log — suivi d'erreurs sans service tiers.
// Le navigateur envoie les erreurs non gérées ici (voir
// src/components/ErrorReporter.tsx) ; le serveur peut aussi appeler
// cette route en interne. Aucune donnée personnelle n'est stockée :
// pas d'IP, pas d'email, pas d'identifiant utilisateur — juste le
// message, l'URL de la page et la trace technique.
// Limite anti-abus : 60 erreurs par minute au total (compteur en
// mémoire, sans identifier qui que ce soit). Au-delà, 429.
// Consultation : /admin-stats (compte admin uniquement).
import { NextResponse } from "next/server";
import { prisma } from "../../../lib/db";

// Fenêtre glissante simple, en mémoire (un seul compteur global,
// pas de clé par visiteur : on ne stocke rien qui identifie quelqu'un).
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 60;
let windowStart = Date.now();
let windowCount = 0;

function rateLimited(): boolean {
  const now = Date.now();
  if (now - windowStart > WINDOW_MS) {
    windowStart = now;
    windowCount = 0;
  }
  windowCount += 1;
  return windowCount > MAX_PER_WINDOW;
}

function clean(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().slice(0, max);
  return trimmed ? trimmed : null;
}

export async function POST(req: Request) {
  if (rateLimited()) {
    return NextResponse.json({ error: "Trop de rapports d'erreur, réessaie plus tard." }, { status: 429 });
  }
  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Corps invalide." }, { status: 400 });
  }
  const message = clean(body.message, 1000);
  if (!message) {
    return NextResponse.json({ error: "Message d'erreur manquant." }, { status: 400 });
  }
  const source = body.source === "server" ? "server" : "client";
  try {
    await prisma.errorLog.create({
      data: {
        source,
        message,
        url: clean(body.url, 500),
        stack: clean(body.stack, 4000),
      },
    });
  } catch (e) {
    // La table n'existe pas encore (prisma db push pas relancé) ou la
    // base est indisponible : on ne casse pas la page pour autant.
    console.error("error-log : enregistrement impossible", e);
    return NextResponse.json({ ok: false, error: "Journal indisponible." }, { status: 503 });
  }
  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { prisma } from "../../../lib/db";
import { getCurrentUser, refreshMonthlyCredits, totalCredits } from "../../../lib/auth";
import { buildClipPlan, maxClipsFor } from "../../../lib/clipPlan";
import { creditsForSeconds } from "../../../lib/pricing";

// Durée de conservation des clips (2 déc. 2026) : un projet (et ses
// clips) est conservé 7 jours dans le compte, puis supprimé
// automatiquement. Affichée dans les CGU, la FAQ et le studio.
const CLIP_RETENTION_DAYS = 7;

// Titre lisible pour un projet (même règle que dans le studio) : un
// nom de fichier brut (« macron-9-mai-2022.webm ») devient
// « Macron 9 mai 2022 ». Les titres sans extension vidéo sont
// laissés tels quels.
function cleanTitle(title: string): string {
  const m = title.match(/^(.*?)\.(mp4|webm|mov|mkv|avi|m4v|wmv|flv|3gp)$/i);
  if (!m) return title;
  const base = m[1].replace(/[-_]+/g, " ").trim();
  if (!base) return title;
  return base.charAt(0).toUpperCase() + base.slice(1);
}

// GET : mes projets (ce compte uniquement).
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Connecte-toi d'abord." }, { status: 401 });
  // Purge paresseuse : les projets de plus de 7 jours sont supprimés
  // (les clips suivent, en cascade) avant de renvoyer la liste.
  const limit = new Date(Date.now() - CLIP_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  await prisma.project
    .deleteMany({ where: { userId: user.id, createdAt: { lt: limit } } })
    .catch(() => undefined);
  const projects = await prisma.project.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { clips: { orderBy: { position: "asc" } } },
  });
  return NextResponse.json({ projects, clipRetentionDays: CLIP_RETENTION_DAYS });
}

// POST : créer un projet et ses clips, en débitant les crédits.
// Le coût dépend uniquement de la durée de la vidéo source :
// 33 crédits = 1 minute, toute minute entamée facturée entière.
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Connecte-toi d'abord." }, { status: 401 });
  try {
    const body = await req.json();
    const durationSeconds = Math.round(Number(body.durationSeconds) || 0);
    // Titre nettoyé dès la réception : en base, un projet s'appelle
    // « Macron 9 mai 2022 », jamais « macron-9-mai-2022.webm ».
    const incomingTitle = cleanTitle(String(body.title || "Vidéo sans titre").slice(0, 120));
    const incomingSourceUrl = body.sourceUrl ? String(body.sourceUrl) : null;
    // Durée déclarée par le navigateur (non vérifiée côté serveur : voir
    // README) — on borne quand même : 1 s minimum, 6 h maximum.
    if (durationSeconds < 1 || durationSeconds > 6 * 60 * 60) {
      return NextResponse.json(
        { error: "Durée de vidéo invalide (entre 1 seconde et 6 heures)." },
        { status: 400 },
      );
    }
    const clipCount = Math.max(1, Math.min(10, Math.round(Number(body.clipCount) || 5)));
    const clipDuration = ["auto", "moins30", "30-60", "60-90"].includes(body.clipDuration)
      ? body.clipDuration
      : "auto";
    // Mots horodatés nettoyés : seuls les mots valides sont gardés, et on
    // plafonne à 20 000 mots pour éviter un corps de requête abusif.
    const words = Array.isArray(body.words)
      ? body.words
          .filter(
            (w: any) =>
              w && typeof w.text === "string" && w.text.trim().length > 0 &&
              Number.isFinite(Number(w.start)) && Number.isFinite(Number(w.end)) &&
              Number(w.start) >= 0 && Number(w.end) >= Number(w.start),
          )
          .slice(0, 20000)
          .map((w: any) => ({
            text: String(w.text).trim().slice(0, 80),
            start: Number(w.start),
            end: Number(w.end),
          }))
      : undefined;
    const cost = creditsForSeconds(durationSeconds);

    // CORRIGÉ (2 déc. 2026) : pas de doublon. Si un projet identique
    // existe déjà (même vidéo + même transcription : même titre nettoyé,
    // même durée, même source, mêmes réglages), on le renvoie tel quel,
    // sans nouveau débit et sans créer de doublon en base.
    // CORRIGÉ (4 déc. 2026) : sauf si une transcription fraîche vient
    // d'être faite (forceNew) — sinon, une nouvelle transcription
    // (ex. en mode serveur après un mode local) rouvrirait l'ancien
    // projet avec ses anciens clips, et la nouvelle transcription ne
    // servirait jamais. Dans ce cas on crée un nouveau projet (avec
    // débit normal) : l'utilisateur a demandé de nouveaux clips.
    const forceNew = body.forceNew === true;
    const candidates = forceNew
      ? []
      : await prisma.project.findMany({
          where: { userId: user.id, durationSeconds, sourceType: body.sourceType === "youtube" ? "youtube" : "upload" },
          orderBy: { createdAt: "desc" },
          take: 10,
          include: { clips: { orderBy: { position: "asc" } } },
        });
    const existing = candidates.find(
      (p) =>
        cleanTitle(p.title) === incomingTitle &&
        (p.sourceUrl ?? null) === incomingSourceUrl &&
        p.clipCount === clipCount &&
        p.clipDuration === clipDuration,
    );
    if (existing) {
      return NextResponse.json({ project: existing, cost: 0, existing: true });
    }

    const fresh = (await refreshMonthlyCredits(user.id)) ?? user;
    if (totalCredits(fresh) < cost) {
      return NextResponse.json(
        {
          error: `Crédits insuffisants : cette vidéo coûte ${cost} crédits, tu en as ${totalCredits(fresh)}. Passe au plan supérieur, ou achète un pack de crédits.`,
          cost,
          balance: totalCredits(fresh),
        },
        { status: 402 },
      );
    }

    // CORRIGÉ (2 déc. 2026) : on construit le plan AVANT tout débit et
    // on refuse si le nombre de clips demandé est impossible (les clips
    // ne se chevauchent pas, 5 s minimum chacun) : jamais de clip en
    // moins sans explication, et jamais de débit dans ce cas.
    const plan = buildClipPlan(durationSeconds, clipCount, clipDuration, words);
    if (plan.length < clipCount) {
      const max = maxClipsFor(durationSeconds);
      return NextResponse.json(
        {
          error: `Impossible de faire ${clipCount} clips distincts sur une vidéo de ${durationSeconds} s avec des clips de cette durée (maximum : ${max}). Choisis moins de clips, ou une durée de clip plus courte. Aucun crédit n'a été débité.`,
          maxClips: max,
        },
        { status: 400 },
      );
    }

    // CORRIGÉ (2 déc. 2026) : débit atomique. Avant, le solde était lu
    // puis mis à jour sans condition : deux générations lancées en même
    // temps pouvaient passer le contrôle de solde toutes les deux et
    // rendre le solde négatif. Maintenant, la mise à jour est
    // conditionnelle (updateMany avec condition de solde) et le débit
    // se fait par décrément : si le solde réel ne suffit plus au moment
    // du débit, la mise à jour ne touche aucune ligne et la génération
    // est refusée (402), sans solde négatif possible.
    let project;
    try {
      project = await prisma.$transaction(async (tx) => {
        const current = await tx.user.findUnique({ where: { id: user.id } });
        if (!current || totalCredits(current) < cost) throw new Error("CREDITS_INSUFFICIENT");
        // Débiter d'abord les crédits mensuels, puis les crédits achetés.
        const monthlyUsed = Math.min(current.creditsMonthly, cost);
        const purchasedUsed = cost - monthlyUsed;
        const debited = await tx.user.updateMany({
          where: {
            id: user.id,
            creditsMonthly: { gte: monthlyUsed },
            creditsPurchased: { gte: purchasedUsed },
          },
          data: {
            creditsMonthly: { decrement: monthlyUsed },
            creditsPurchased: { decrement: purchasedUsed },
          },
        });
        if (debited.count === 0) throw new Error("CREDITS_INSUFFICIENT");
        return tx.project.create({
          data: {
            userId: user.id,
            title: incomingTitle,
            sourceType: body.sourceType === "youtube" ? "youtube" : "upload",
            sourceUrl: body.sourceUrl ? String(body.sourceUrl) : null,
            durationSeconds,
            clipCount,
            clipDuration,
            status: "done",
            clips: {
              create: plan.map((c, i) => ({
                position: i,
                title: c.title,
                startSecond: c.start,
                endSecond: c.end,
                score: c.score,
                caption: c.caption,
              })),
            },
          },
          include: { clips: { orderBy: { position: "asc" } } },
        });
      });
    } catch (e: any) {
      if (e?.message === "CREDITS_INSUFFICIENT") {
        const now = await prisma.user.findUnique({ where: { id: user.id } });
        const balance = now ? totalCredits(now) : 0;
        return NextResponse.json(
          {
            error: `Crédits insuffisants : cette vidéo coûte ${cost} crédits, tu en as ${balance} (une autre génération vient peut-être de les utiliser). Aucun crédit n'a été débité pour cette génération.`,
            cost,
            balance,
          },
          { status: 402 },
        );
      }
      throw e;
    }
    return NextResponse.json({ project, cost, indicative: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Génération impossible pour le moment." }, { status: 500 });
  }
}

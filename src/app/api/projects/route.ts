import { NextResponse } from "next/server";
import { prisma } from "../../../lib/db";
import { getCurrentUser, refreshMonthlyCredits, totalCredits } from "../../../lib/auth";
import { buildClipPlan } from "../../../lib/clipPlan";
import { creditsForSeconds } from "../../../lib/pricing";

// GET : mes projets (ce compte uniquement).
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Connecte-toi d'abord." }, { status: 401 });
  const projects = await prisma.project.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { clips: { orderBy: { position: "asc" } } },
  });
  return NextResponse.json({ projects });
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

    // CORRIGÉ : débit + création du projet dans la même transaction.
    // Avant, le débit avait lieu d'abord : si la création du projet
    // échouait ensuite, les crédits étaient perdus sans clips.
    const plan = buildClipPlan(durationSeconds, clipCount, clipDuration, words);
    const project = await prisma.$transaction(async (tx) => {
      // Débiter d'abord les crédits mensuels, puis les crédits achetés.
      const monthlyUsed = Math.min(fresh.creditsMonthly, cost);
      const purchasedUsed = cost - monthlyUsed;
      await tx.user.update({
        where: { id: user.id },
        data: {
          creditsMonthly: fresh.creditsMonthly - monthlyUsed,
          creditsPurchased: fresh.creditsPurchased - purchasedUsed,
        },
      });
      return tx.project.create({
        data: {
          userId: user.id,
          title: String(body.title || "Vidéo sans titre").slice(0, 120),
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
    return NextResponse.json({ project, cost, indicative: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Génération impossible pour le moment." }, { status: 500 });
  }
}

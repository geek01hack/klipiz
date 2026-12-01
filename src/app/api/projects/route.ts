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
    const durationSeconds = Math.max(1, Math.round(Number(body.durationSeconds) || 0));
    const clipCount = Math.max(1, Math.min(10, Math.round(Number(body.clipCount) || 5)));
    const clipDuration = ["auto", "moins30", "30-60", "60-90"].includes(body.clipDuration)
      ? body.clipDuration
      : "auto";
    const words = Array.isArray(body.words) ? body.words : undefined;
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

    // Débiter d'abord les crédits mensuels, puis les crédits achetés.
    const monthlyUsed = Math.min(fresh.creditsMonthly, cost);
    const purchasedUsed = cost - monthlyUsed;
    await prisma.user.update({
      where: { id: user.id },
      data: {
        creditsMonthly: fresh.creditsMonthly - monthlyUsed,
        creditsPurchased: fresh.creditsPurchased - purchasedUsed,
      },
    });

    const plan = buildClipPlan(durationSeconds, clipCount, clipDuration, words);
    const project = await prisma.project.create({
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
    return NextResponse.json({ project, cost, indicative: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Génération impossible pour le moment." }, { status: 500 });
  }
}

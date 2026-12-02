// /admin-stats — petit tableau de bord privé.
// Lisible seulement par le compte admin (ADMIN_EMAIL, par défaut
// lksprince00@gmail.com). Les autres voient un message « connecte-toi »
// sans aucun chiffre. Affiche : comptes, projets, paiements par statut,
// crédits distribués, et les 20 dernières erreurs (voir /api/error-log).
// Les pages vues et les événements (génération, export) sont dans
// Vercel Analytics (gratuit, sans cookie) : tableau de bord Vercel du
// projet, onglet Analytics. Aucune donnée personnelle n'est affichée ici.
import Link from "next/link";
import { getCurrentUser } from "../../lib/auth";
import { prisma } from "../../lib/db";

export const dynamic = "force-dynamic";

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL ?? "lksprince00@gmail.com").trim().toLowerCase();

export default async function AdminStatsPage() {
  const user = await getCurrentUser();
  if (!user || user.email.toLowerCase() !== ADMIN_EMAIL) {
    return (
      <div className="mx-auto max-w-xl py-12 text-center">
        <h1 className="font-display text-2xl font-bold">Statistiques privées</h1>
        <p className="mt-3 text-dim">
          Cette page est réservée au compte administrateur. Connecte-toi avec le compte admin pour la voir.
        </p>
        <Link href="/login" className="mt-6 inline-block rounded-full bg-accent px-5 py-2.5 font-bold text-accentText">
          Se connecter
        </Link>
      </div>
    );
  }

  const [userCount, projectCount, clipCount, payments, credits, errors] = await Promise.all([
    prisma.user.count(),
    prisma.project.count(),
    prisma.clip.count(),
    prisma.payment.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.user.aggregate({ _sum: { creditsMonthly: true, creditsPurchased: true } }),
    prisma.errorLog.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  const paidCount = payments.find((p) => p.status === "PAID")?._count._all ?? 0;
  const pendingCount = payments.find((p) => p.status === "PENDING")?._count._all ?? 0;

  return (
    <div className="py-8">
      <h1 className="font-display text-2xl font-bold">Statistiques (admin)</h1>
      <p className="mt-2 text-sm text-dim">
        Chiffres réels de la base. Pages vues et événements (génération, export) : tableau de bord Vercel du projet,
        onglet Analytics.
      </p>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Comptes", value: userCount },
          { label: "Projets", value: projectCount },
          { label: "Clips générés", value: clipCount },
          { label: "Paiements payés", value: paidCount },
        ].map((c) => (
          <div key={c.label} className="rounded-card border border-border bg-surface p-4">
            <p className="text-2xl font-bold text-accent">{c.value}</p>
            <p className="mt-1 text-sm text-dim">{c.label}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 rounded-card border border-border bg-surface p-4">
        <h2 className="font-display text-lg font-bold">Paiements et crédits</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-dim">
          <li>Paiements en attente (PENDING) : {pendingCount}</li>
          <li>
            Crédits mensuels distribués : {credits._sum.creditsMonthly ?? 0} — crédits achetés (packs) :{" "}
            {credits._sum.creditsPurchased ?? 0}
          </li>
        </ul>
      </div>

      <div className="mt-6 rounded-card border border-border bg-surface p-4">
        <h2 className="font-display text-lg font-bold">20 dernières erreurs</h2>
        {errors.length === 0 ? (
          <p className="mt-2 text-sm text-dim">Aucune erreur enregistrée pour l&apos;instant.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {errors.map((e) => (
              <li key={e.id} className="rounded-lg border border-border bg-surface2 p-3 text-sm">
                <p className="font-semibold text-text">{e.message}</p>
                <p className="mt-1 text-xs text-dim">
                  {e.source} — {e.url ?? "page inconnue"} — {e.createdAt.toLocaleString("fr-FR")}
                </p>
                {e.stack ? <pre className="mt-2 overflow-x-auto whitespace-pre-wrap text-xs text-dim">{e.stack}</pre> : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

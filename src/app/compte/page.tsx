"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Pricing from "../../components/Pricing";
import { PLAN_ORDER, PLANS, PACK_ORDER, PACKS, eurLabel } from "../../lib/pricing";

export default function ComptePage() {
  const [me, setMe] = useState<any>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const r = await fetch("/api/auth/me").then((x) => x.json()).catch(() => ({}));
    setMe(r.user ?? null);
  }
  useEffect(() => {
    load();
  }, []);

  async function activate(kind: "plan" | "pack", ref: string) {
    setBusy(true);
    setMsg("");
    const res = await fetch("/api/credits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, ref }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    setMsg(data.message || data.error || "");
    await load();
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/";
  }

  if (me === null) {
    return (
      <div className="py-12">
        <h1 className="text-2xl font-bold">Mon compte</h1>
        <p className="mt-4">
          <Link className="font-semibold underline" href="/login">Connecte-toi</Link> pour voir ton compte.
        </p>
      </div>
    );
  }

  return (
    <div className="py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Mon compte</h1>
        <button onClick={logout} className="rounded border px-4 py-2 text-sm font-semibold">Se déconnecter</button>
      </div>
      <p className="mt-2 text-sm">Email : {me.email}</p>
      <div className="mt-4 rounded-xl border bg-white p-4">
        <p className="font-bold">Crédits épuisés ?</p>
        <p className="mt-1 text-sm">
          Solde : <strong>{me.totalCredits} crédits</strong> ({me.creditsMonthly} mensuels + {me.creditsPurchased} achetés, qui n&apos;expirent jamais). Plan : {me.plan}.
        </p>
        <p className="mt-1 text-sm">Deux choix : passer au plan supérieur, ou acheter un pack.</p>
        {msg && <p className="mt-2 rounded bg-yellow-50 p-3 text-sm">{msg}</p>}
        <p className="mt-2 text-xs text-gray-500">
          Paiement FedaPay : à brancher (voir src/lib/fedapay.ts). En production, l&apos;activation
          se fait après confirmation du paiement. En développement avec DEMO_MODE=true, les
          boutons ci-dessous créditent le compte sans paiement, pour tester.
        </p>
      </div>

      <h2 className="mt-8 text-xl font-bold">Changer de plan</h2>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        {PLAN_ORDER.filter((id) => id !== "free").map((id) => {
          const p = PLANS[id];
          return (
            <div key={id} className="rounded-xl border bg-white p-4">
              <p className="font-bold">{p.name}</p>
              <p className="mt-1 text-lg font-extrabold">{p.priceFcfa.toLocaleString("fr-FR")} FCFA / mois</p>
              <p className="text-xs text-gray-500">{eurLabel(p.priceFcfa)} / mois</p>
              <p className="mt-1 text-sm">{p.credits} crédits / mois</p>
              <button onClick={() => activate("plan", id)} disabled={busy} className="mt-3 w-full rounded bg-nuit px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
                Choisir {p.name}
              </button>
            </div>
          );
        })}
      </div>

      <h2 className="mt-8 text-xl font-bold">Acheter un pack de crédits</h2>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        {PACK_ORDER.map((id) => {
          const pack = PACKS[id];
          return (
            <div key={id} className="rounded-xl border bg-white p-4">
              <p className="font-bold">{pack.name}</p>
              <p className="mt-1 text-lg font-extrabold">{pack.priceFcfa.toLocaleString("fr-FR")} FCFA</p>
              <p className="text-xs text-gray-500">{eurLabel(pack.priceFcfa)}</p>
              <p className="mt-1 text-sm">{pack.credits} crédits — n&apos;expire jamais</p>
              <button onClick={() => activate("pack", id)} disabled={busy} className="mt-3 w-full rounded bg-nuit px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
                Acheter ce pack
              </button>
            </div>
          );
        })}
      </div>

      <div className="mt-8">
        <Pricing />
      </div>
    </div>
  );
}

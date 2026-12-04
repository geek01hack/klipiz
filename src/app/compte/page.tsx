"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { PLAN_ORDER, PLANS, PACK_ORDER, PACKS, eurLabel } from "../../lib/pricing";

export default function ComptePage() {
  // CORRIGÉ (4 déc. 2026) : me = undefined tant que la vérification
  // d'authentification n'est pas terminée, null une fois vérifié
  // déconnecté. Avant, me partait de null, donc la page affichait
  // brièvement « Connecte-toi pour voir ton compte » à chaque visite,
  // même connecté (flash de l'état déconnecté).
  const [me, setMe] = useState<any>(undefined);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [verifyMsg, setVerifyMsg] = useState("");
  const [verifyBusy, setVerifyBusy] = useState(false);
  // CORRIGÉ (1er déc.) : vrai état du mode démo, lu côté serveur
  // (GET /api/credits). Avant, le texte ci-dessous parlait de
  // DEMO_MODE=true en dur, même en production où la démo est refusée.
  const [demoMode, setDemoMode] = useState(false);

  async function load() {
    const r = await fetch("/api/auth/me").then((x) => x.json()).catch(() => ({}));
    setMe(r.user ?? null);
    const c = await fetch("/api/credits").then((x) => x.json()).catch(() => ({}));
    if (typeof c.demoMode === "boolean") setDemoMode(c.demoMode);
  }
  useEffect(() => {
    load();
    // Retour de la page de paiement SasPay : message selon la vérification serveur.
    const q = new URLSearchParams(window.location.search).get("payment");
    if (q === "success") setMsg("Paiement confirmé, ton plan / pack est activé. Merci !");
    else if (q === "pending") setMsg("Paiement pas encore confirmé : réessaie dans quelques minutes, ou contacte-nous.");
    else if (q === "failed") setMsg("Paiement non abouti : aucun débit, tu peux réessayer.");
    // CORRIGÉ (2 déc. 2026) : « none » ne veut plus dire « paiement non
    // vérifié » dans tous les cas. La route /api/saspay/confirm ne
    // renvoie « none » que quand il n'y a AUCUN paiement en attente ET
    // aucun paiement récent déjà confirmé (le cas « déjà payé par le
    // webhook » renvoie « success »). Le message le dit : vérifie le
    // solde, qui a peut-être déjà été crédité.
    else if (q === "none") setMsg("Aucun paiement en attente trouvé : si tu viens de payer, ton paiement a peut-être déjà été confirmé — vérifie ton solde ci-dessus. S'il n'a pas changé, contacte-nous.");
    else if (q === "error") setMsg("On n'a pas pu vérifier ton paiement : réessaie ou contacte-nous.");
  }, []);

  async function activate(kind: "plan" | "pack", ref: string) {
    // CORRIGÉ (2 déc. 2026) : acheter un plan REMPLACE les crédits
    // mensuels actuels par ceux du nouveau plan (voir fulfillPayment).
    // On prévient avant le paiement quand des crédits mensuels restants
    // seront écrasés. Les crédits achetés en pack ne sont pas touchés.
    if (kind === "plan" && me && me.creditsMonthly > 0) {
      const plan = PLANS[ref as keyof typeof PLANS];
      if (
        plan &&
        !window.confirm(
          `Attention : il te reste ${me.creditsMonthly} crédits mensuels. En achetant le plan ${plan.name}, ils seront remplacés par ${plan.credits.toLocaleString("fr-FR")} crédits — tes ${me.creditsMonthly} crédits restants seront perdus. Tes crédits achetés en pack (${me.creditsPurchased}) ne sont pas touchés. Continuer quand même ?`,
        )
      ) {
        return;
      }
    }
    setBusy(true);
    setMsg("");
    const res = await fetch("/api/credits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, ref }),
    });
    const data = await res.json().catch(() => ({}));
    // CORRIGÉ : session expirée = on le dit et on renvoie vers la
    // connexion, au lieu d'essayer un checkout avec un compte inconnu.
    if (res.status === 401) {
      setBusy(false);
      setMsg("Ta session a expiré : reconnecte-toi, puis réessaie.");
      return;
    }
    // Hors démo : créer une session de checkout SasPay et rediriger vers
    // la page de paiement hébergée (Mobile Money / carte). Le crédit
    // n'a lieu qu'après vérification serveur du paiement.
    if (data.needsPayment) {
      const pay = await fetch("/api/saspay/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, ref }),
      });
      const payData = await pay.json().catch(() => ({}));
      setBusy(false);
      if (payData.checkoutUrl) {
        window.location.href = payData.checkoutUrl;
        return;
      }
      setMsg(payData.error || "Paiement indisponible pour le moment.");
      return;
    }
    setBusy(false);
    setMsg(data.message || data.error || "");
    await load();
    // L'en-tête affiche le solde : on le prévient de se rafraîchir
    // (utile en démo, quand l'activation crédite sans paiement).
    window.dispatchEvent(new Event("klipiz:credits-changed"));
  }

  async function resendVerification() {
    setVerifyBusy(true);
    setVerifyMsg("");
    const res = await fetch("/api/auth/resend-verification", { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setVerifyBusy(false);
    setVerifyMsg(data.message || data.error || "");
    await load();
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    // Efface aussi la session NextAuth (connexion Google).
    const { signOut } = await import("next-auth/react");
    await signOut({ redirect: false }).catch(() => undefined);
    window.location.href = "/";
  }

  // Authentification en cours de vérification : état de chargement
  // neutre, jamais le message déconnecté.
  if (me === undefined) {
    return (
      <div className="py-12">
        <h1 className="font-display text-2xl font-bold">Mon compte</h1>
        <p className="mt-4 text-dim">Chargement de ton compte…</p>
      </div>
    );
  }

  if (me === null) {
    return (
      <div className="py-12">
        <h1 className="font-display text-2xl font-bold">Mon compte</h1>
        <p className="mt-4">
          <Link className="font-semibold text-accent underline" href="/login">Connecte-toi</Link> pour voir ton compte.
        </p>
      </div>
    );
  }

  return (
    <div className="py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold">Mon compte</h1>
        <button onClick={logout} className="rounded-full border border-border px-4 py-2 text-sm font-semibold text-dim">Se déconnecter</button>
      </div>
      <p className="mt-2 text-sm text-dim">Email : <span className="font-semibold text-text">{me.email}</span></p>
      {/* Vérification d'e-mail : informative seulement — un compte non
          vérifié peut toujours utiliser Klipiz. */}
      {me.emailVerified === false && (
        <div className="mt-4 rounded-[14px] border border-coral bg-surface p-5">
          <p className="font-bold">Ton e-mail n&apos;est pas vérifié</p>
          <p className="mt-1 text-sm">
            On t&apos;a envoyé un e-mail de vérification à ton inscription. Vérifie ta boîte de réception (et les spams).
            Sans vérification, ton compte marche normalement — mais confirme ton adresse pour être sûr de recevoir nos messages importants.
          </p>
          <button onClick={resendVerification} disabled={verifyBusy} className="mt-3 rounded-full bg-accent px-4 py-2 text-sm font-bold text-accentText disabled:opacity-50">
            {verifyBusy ? "Envoi…" : "Renvoyer l'e-mail de vérification"}
          </button>
          {verifyMsg && <p className="mt-2 text-sm">{verifyMsg}</p>}
        </div>
      )}
      {me.emailVerified === true && (
        <p className="mt-2 text-sm text-dim">E-mail vérifié ✓</p>
      )}
      {/* Solde : le bandeau « Crédits épuisés ? » ne s'affiche que quand le
          solde ne permet plus de couper une seule minute (moins de 33
          crédits). Sinon, on affiche simplement le solde et le plan. */}
      <div className="mt-4 rounded-[14px] border border-border bg-surface p-5">
        {(me.totalCredits ?? 0) < 33 ? (
          <>
            <p className="font-bold">Crédits épuisés ?</p>
            <p className="mt-1 text-sm">
              Solde : <strong>{me.totalCredits} crédits</strong> ({me.creditsMonthly} {me.plan === "free" ? "d'essai (une seule fois, à l'inscription)" : "mensuels"} + {me.creditsPurchased} achetés, qui n&apos;expirent jamais). Plan : {me.plan}.
            </p>
            <p className="mt-1 text-sm">Deux choix : passer au plan supérieur, ou acheter un pack.</p>
          </>
        ) : (
          <>
            <p className="font-bold">Ton solde</p>
            <p className="mt-1 text-sm">
              <strong>{me.totalCredits} crédits</strong> ({me.creditsMonthly} {me.plan === "free" ? "d'essai (une seule fois, à l'inscription)" : "mensuels"} + {me.creditsPurchased} achetés, qui n&apos;expirent jamais). Plan : {me.plan}.
            </p>
          </>
        )}
        {msg && <p className="mt-2 rounded-lg bg-surface2 p-3 text-sm">{msg}</p>}
        {msg && (
          <p className="mt-2 text-sm">
            <Link className="font-semibold text-accent underline" href="/contact">Contacter le support (WhatsApp, réponse sous 2 à 4 heures ouvrées) →</Link>
          </p>
        )}
        <p className="mt-2 text-xs text-dim">
          Paiement par Mobile Money ou par carte. Ton plan s&apos;active dès que ton paiement est confirmé.
          {demoMode ? " Mode test : aucun paiement réel." : ""}
        </p>
      </div>

      <h2 className="mt-8 font-display text-xl font-bold">Changer de plan</h2>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        {PLAN_ORDER.filter((id) => id !== "free").map((id) => {
          const p = PLANS[id];
          return (
            <div key={id} className="rounded-[14px] border border-border bg-surface p-5">
              <p className="font-display font-bold">{p.name}</p>
              <p className="mt-1 font-display text-lg font-extrabold">{p.priceFcfa.toLocaleString("fr-FR")} FCFA / mois</p>
              <p className="text-xs text-dim">{eurLabel(p.priceFcfa)} / mois</p>
              <p className="mt-1 text-sm">{p.credits.toLocaleString("fr-FR")} crédits / mois</p>
              <button onClick={() => activate("plan", id)} disabled={busy} className="mt-3 w-full rounded-full bg-accent px-3 py-2 text-sm font-bold text-accentText disabled:opacity-50">
                Choisir {p.name}
              </button>
            </div>
          );
        })}
      </div>

      <h2 className="mt-8 font-display text-xl font-bold">Acheter un pack de crédits</h2>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        {PACK_ORDER.map((id) => {
          const pack = PACKS[id];
          return (
            <div key={id} className="rounded-[14px] border border-border bg-surface p-5">
              <p className="font-display font-bold">{pack.name}</p>
              <p className="mt-1 font-display text-lg font-extrabold">{pack.priceFcfa.toLocaleString("fr-FR")} FCFA</p>
              <p className="text-xs text-dim">{eurLabel(pack.priceFcfa)}</p>
              <p className="mt-1 text-sm">{pack.credits} crédits — n&apos;expire jamais</p>
              <button onClick={() => activate("pack", id)} disabled={busy} className="mt-3 w-full rounded-full bg-accent px-3 py-2 text-sm font-bold text-accentText disabled:opacity-50">
                Acheter ce pack
              </button>
            </div>
          );
        })}
      </div>

      <p className="mt-8 text-xs text-dim">
        Le prix à payer est celui en FCFA. L&apos;équivalent en euros est indicatif, au taux de
        1 € = 655,957 FCFA. Aucun prix en dollars.
      </p>
      <p className="mt-2 text-xs text-dim">
        Acheter un plan remplace tes crédits mensuels actuels par ceux du nouveau plan : les
        crédits mensuels restants sont perdus. Tes crédits achetés en pack ne sont pas touchés,
        ils n&apos;expirent jamais.
      </p>
    </div>
  );
}

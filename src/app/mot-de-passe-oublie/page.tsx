"use client";
import { useState } from "react";
import Link from "next/link";

export default function MotDePasseOubliePage() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setBusy(true);
    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    setMsg(data.message || data.error || "Si un compte existe avec cet e-mail, tu vas recevoir un lien de réinitialisation.");
  }

  return (
    <div className="mx-auto max-w-md px-4 pb-16 pt-10">
      <div className="flex items-center justify-between">
        <Link href="/" className="font-display text-xl font-extrabold tracking-tight">
          Klip<span className="text-accent">iz</span>
        </Link>
        <Link href="/" className="rounded-full border border-border px-3 py-1.5 text-sm font-semibold">
          ← Retour à l&apos;accueil
        </Link>
      </div>
      <div className="mt-6 rounded-[14px] border border-border bg-surface p-6">
        <h1 className="font-display text-2xl font-extrabold">Mot de passe oublié ?</h1>
        <p className="mt-1 text-sm text-dim">
          Entre ton e-mail : si un compte existe avec cette adresse, tu recevras un lien pour choisir un nouveau mot de passe (valable 1 heure).
        </p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="block text-sm font-semibold">
            Email
            <input className="mt-1 w-full rounded-lg border border-border bg-surface2 px-3 py-2.5 text-sm" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          {msg && <p className="rounded-lg bg-surface2 p-3 text-sm">{msg}</p>}
          <button disabled={busy} className="w-full rounded-full bg-accent px-6 py-3 font-bold text-accentText disabled:opacity-50">
            {busy ? "Envoi…" : "Envoyer le lien de réinitialisation"}
          </button>
        </form>
        <p className="mt-4 text-sm text-dim">
          Tu te souviens de ton mot de passe ?{" "}
          <Link className="font-semibold text-accent underline" href="/login">Se connecter</Link>
        </p>
        <p className="mt-2 text-xs text-dim">
          Ton compte a été créé avec Google ? Pas besoin de mot de passe : connecte-toi avec le bouton « Continuer avec Google » sur la page de connexion.
        </p>
      </div>
    </div>
  );
}

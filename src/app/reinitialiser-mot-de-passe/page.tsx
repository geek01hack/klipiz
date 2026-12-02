"use client";
import { useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";

function ReinitialiserContent() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 8) return setError("Mot de passe (8 caractères minimum) requis.");
    if (password !== confirm) return setError("Les deux mots de passe ne correspondent pas.");
    setBusy(true);
    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(data.error || "Réinitialisation impossible.");
    router.push("/login");
  }

  if (!token) {
    return (
      <div className="mt-6 rounded-[14px] border border-border bg-surface p-6">
        <h1 className="font-display text-2xl font-extrabold">Lien invalide</h1>
        <p className="mt-4 rounded-lg border border-coral px-4 py-3 text-sm font-semibold text-coral">
          Ce lien de réinitialisation est incomplet (pas de jeton).
        </p>
        <p className="mt-4 text-sm text-dim">
          Demande un nouveau lien depuis la page{" "}
          <Link className="font-semibold text-accent underline" href="/mot-de-passe-oublie">Mot de passe oublié</Link>.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-6 rounded-[14px] border border-border bg-surface p-6">
      <h1 className="font-display text-2xl font-extrabold">Choisis un nouveau mot de passe</h1>
      <p className="mt-1 text-sm text-dim">Le lien est valable 1 heure, et ne marche qu&apos;une seule fois.</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <label className="block text-sm font-semibold">
          Nouveau mot de passe (8 caractères minimum)
          <input className="mt-1 w-full rounded-lg border border-border bg-surface2 px-3 py-2.5 text-sm" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <label className="block text-sm font-semibold">
          Confirme le nouveau mot de passe
          <input className="mt-1 w-full rounded-lg border border-border bg-surface2 px-3 py-2.5 text-sm" type="password" required minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </label>
        {error && <p className="rounded-lg border border-coral px-4 py-3 text-sm font-semibold text-coral">{error}</p>}
        <button disabled={busy} className="w-full rounded-full bg-accent px-6 py-3 font-bold text-accentText disabled:opacity-50">
          {busy ? "Changement…" : "Changer mon mot de passe"}
        </button>
      </form>
      <p className="mt-4 text-sm text-dim">
        Après le changement, tu devras te reconnecter partout avec ton nouveau mot de passe.
      </p>
    </div>
  );
}

export default function ReinitialiserMotDePassePage() {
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
      <Suspense fallback={<p className="mt-6 text-sm text-dim">Chargement…</p>}>
        <ReinitialiserContent />
      </Suspense>
    </div>
  );
}

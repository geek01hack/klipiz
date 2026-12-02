"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import GoogleButton from "../../components/GoogleButton";

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const res = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(data.error || "Inscription impossible.");
    router.push("/studio");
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
        <div className="grid grid-cols-2 gap-2">
          <Link href="/login" className="rounded-lg bg-surface2 px-4 py-3 text-center text-sm font-bold">
            Se connecter
          </Link>
          <span className="rounded-lg bg-accent px-4 py-3 text-center text-sm font-bold text-accentText">
            Créer un compte
          </span>
        </div>
        <h1 className="mt-6 font-display text-2xl font-extrabold">Crée ton compte gratuit</h1>
        <p className="mt-1 text-sm text-dim">
          330 crédits gratuits à l&apos;inscription, soit 10 minutes de vidéo, sans carte.
        </p>
        <div className="mt-6">
          <GoogleButton label="S'inscrire avec Google" />
          <div className="my-5 flex items-center gap-3 text-xs text-dim">
            <span className="h-px flex-1 bg-border" />
            ou avec ton email
            <span className="h-px flex-1 bg-border" />
          </div>
        </div>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="block text-sm font-semibold">
            Email
            <input className="mt-1 w-full rounded-lg border border-border bg-surface2 px-3 py-2.5 text-sm" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="block text-sm font-semibold">
            Mot de passe (8 caractères minimum)
            <input className="mt-1 w-full rounded-lg border border-border bg-surface2 px-3 py-2.5 text-sm" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          {error && <p className="rounded-lg border border-coral px-4 py-3 text-sm font-semibold text-coral">{error}</p>}
          <button disabled={busy} className="w-full rounded-full bg-accent px-6 py-3 font-bold text-accentText disabled:opacity-50">
            {busy ? "Création…" : "Créer mon compte gratuit"}
          </button>
        </form>
        <p className="mt-4 text-sm text-dim">
          Déjà un compte ?{" "}
          <Link className="font-semibold text-accent underline" href="/login">Se connecter</Link>
        </p>
        <p className="mt-2 text-xs text-dim">
          En créant ton compte, tu acceptes les{" "}
          <Link className="font-semibold text-accent underline" href="/cgu">conditions d&apos;utilisation</Link>.
          Tes clips sont conservés 7 jours dans ton compte, puis supprimés automatiquement.
          Tu recevras un e-mail pour vérifier ton adresse (lien valable 24 heures) — ton compte marche même sans vérification.
        </p>
      </div>
    </div>
  );
}

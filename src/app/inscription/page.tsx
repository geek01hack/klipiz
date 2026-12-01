"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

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
    <div className="mx-auto max-w-md py-12">
      <h1 className="text-2xl font-bold">Créer un compte</h1>
      <p className="mt-2 text-sm text-gray-700">
        330 crédits gratuits à l&apos;inscription, soit 10 minutes de vidéo, sans carte.
      </p>
      <form onSubmit={submit} className="mt-6 space-y-4 rounded-xl border bg-white p-6">
        <label className="block text-sm">
          Email
          <input className="mt-1 w-full rounded border px-3 py-2" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="block text-sm">
          Mot de passe (8 caractères minimum)
          <input className="mt-1 w-full rounded border px-3 py-2" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p className="text-sm text-red-700">{error}</p>}
        <button disabled={busy} className="w-full rounded bg-nuit px-4 py-2 font-semibold text-white disabled:opacity-50">
          {busy ? "Création…" : "Créer mon compte gratuit"}
        </button>
      </form>
      <p className="mt-4 text-sm">
        Déjà un compte ? <Link className="font-semibold underline" href="/login">Se connecter</Link>
      </p>
    </div>
  );
}

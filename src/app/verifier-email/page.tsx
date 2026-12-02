"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function VerifierEmailContent() {
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!token) {
      setState("error");
      setMsg("Lien de vérification invalide (pas de jeton).");
      return;
    }
    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then((r) => r.json().then((d) => ({ ok: r.ok, data: d })))
      .then(({ ok, data }) => {
        if (ok) {
          setState("ok");
          setMsg("Ton e-mail est vérifié. Merci !");
        } else {
          setState("error");
          setMsg(data.error || "Vérification impossible.");
        }
      })
      .catch(() => {
        setState("error");
        setMsg("Vérification impossible pour le moment.");
      });
  }, [token]);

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
        <h1 className="font-display text-2xl font-extrabold">Vérification de ton e-mail</h1>
        {state === "loading" && <p className="mt-4 text-sm text-dim">Vérification en cours…</p>}
        {state === "ok" && (
          <>
            <p className="mt-4 rounded-lg bg-surface2 p-3 text-sm font-semibold">{msg}</p>
            <Link href="/studio" className="mt-4 block w-full rounded-full bg-accent px-6 py-3 text-center font-bold text-accentText">
              Aller au studio
            </Link>
          </>
        )}
        {state === "error" && (
          <>
            <p className="mt-4 rounded-lg border border-coral px-4 py-3 text-sm font-semibold text-coral">{msg}</p>
            <p className="mt-4 text-sm text-dim">
              Le lien est valable 24 heures et ne marche qu&apos;une seule fois. Si ton lien a expiré,
              connecte-toi puis demande un nouvel e-mail depuis ton compte.
            </p>
            <Link href="/login" className="mt-4 block w-full rounded-full bg-accent px-6 py-3 text-center font-bold text-accentText">
              Se connecter
            </Link>
            <p className="mt-4 text-sm text-dim">
              Pas encore de compte ?{" "}
              <Link className="font-semibold text-accent underline" href="/inscription">Créer un compte</Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}

export default function VerifierEmailPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-md px-4 pb-16 pt-10"><p className="text-sm text-dim">Chargement…</p></div>}>
      <VerifierEmailContent />
    </Suspense>
  );
}

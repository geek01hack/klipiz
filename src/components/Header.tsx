// Header : affiche « Se déconnecter » et le solde quand on est connecté,
// au lieu de proposer « Se connecter » à un utilisateur déjà connecté
// (bug : le header ne connaissait pas l'état de connexion).
"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";

export default function Header() {
  const [me, setMe] = useState<any>(undefined);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setMe(d.user ?? null))
      .catch(() => setMe(null));
  }, []);

  // CORRIGÉ (1er déc.) : l'en-tête ne se rafraîchissait jamais après un
  // débit (il affichait encore 330 crédits après une génération).
  // Le studio et /compte envoient « klipiz:credits-changed » après chaque
  // débit / crédit : l'en-tête recharge alors le solde.
  useEffect(() => {
    const refresh = () => {
      fetch("/api/auth/me")
        .then((r) => r.json())
        .then((d) => setMe(d.user ?? null))
        .catch(() => undefined);
    };
    window.addEventListener("klipiz:credits-changed", refresh);
    return () => window.removeEventListener("klipiz:credits-changed", refresh);
  }, []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    // Efface aussi la session NextAuth (connexion Google).
    await signOut({ redirect: false }).catch(() => undefined);
    window.location.href = "/";
  }

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-bg/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <Link href="/" className="flex items-center" aria-label="Klipiz — retour à l'accueil">
          <img src="/logo.svg" alt="Klipiz" width={116} height={32} className="h-8 w-auto" />
        </Link>
        <nav className="hidden items-center gap-1 text-sm sm:flex">
          <Link href="/#fonctionnement" className="rounded-full px-3 py-2 hover:bg-surface2">
            Fonctionnement
          </Link>
          <Link href="/#fonctionnalites" className="rounded-full px-3 py-2 hover:bg-surface2">
            Fonctionnalités
          </Link>
          <Link href="/#tarifs" className="rounded-full px-3 py-2 hover:bg-surface2">
            Tarifs
          </Link>
          <Link href="/#faq" className="rounded-full px-3 py-2 hover:bg-surface2">
            FAQ
          </Link>
          <Link href="/studio" className="rounded-full px-3 py-2 hover:bg-surface2">
            Studio
          </Link>
          <Link href="/compte" className="rounded-full px-3 py-2 hover:bg-surface2">
            Mon compte
          </Link>
        </nav>
        <div className="flex items-center gap-2 text-sm">
          {me ? (
            <>
              <span className="hidden rounded-full bg-accent px-3 py-1.5 text-xs font-extrabold text-accentText md:inline">
                ⚡ {me.totalCredits} crédits
              </span>
              <button onClick={logout} className="rounded-full border border-border px-3 py-1.5 font-semibold">
                Se déconnecter
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="rounded-full border border-border px-3 py-1.5 font-semibold">
                Se connecter
              </Link>
              <Link
                href="/inscription"
                className="rounded-full bg-accent px-3 py-1.5 font-bold text-accentText"
              >
                Commencer gratuitement
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

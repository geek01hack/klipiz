// Header : affiche « Se déconnecter » et le solde quand on est connecté,
// au lieu de proposer « Se connecter » à un utilisateur déjà connecté.
// CORRIGÉ (4 déc. 2026) : me = undefined tant que la vérification
// d'authentification n'est pas terminée, null une fois vérifié
// déconnecté. Avant, les deux cas étaient confondus (me falsy), donc
// les liens « Se connecter » / « Commencer gratuitement » s'affichaient
// tant que /api/auth/me n'avait pas répondu — y compris pour un
// utilisateur connecté. Maintenant : chargement neutre pendant la
// vérification, liens de connexion/inscription seulement si vraiment
// déconnecté, solde + « Se déconnecter » seulement si connecté.
"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";

export default function Header() {
  const [me, setMe] = useState<any>(undefined);
  // Menu mobile : la navigation complète est cachée sous 640 px (sm) —
  // sans menu, un téléphone n'avait aucun lien vers Tarifs, FAQ, Studio
  // ou Mon compte. Le bouton ☰ ouvre un panneau vertical.
  const [menuOpen, setMenuOpen] = useState(false);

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
        <div className="flex min-w-0 items-center gap-2 text-sm">
          {me === undefined ? (
            <span className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold text-dim">
              Chargement…
            </span>
          ) : me ? (
            <>
              <span className="rounded-full bg-accent px-3 py-1.5 text-xs font-extrabold text-accentText">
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
                <span className="sm:hidden">Commencer</span>
                <span className="hidden sm:inline">Commencer gratuitement</span>
              </Link>
            </>
          )}
          <button
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={menuOpen}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-border text-base font-bold sm:hidden"
          >
            {menuOpen ? "✕" : "☰"}
          </button>
        </div>
      </div>
      {menuOpen && (
        <nav className="border-t border-border px-4 py-2 text-sm sm:hidden">
          {[
            ["Fonctionnement", "/#fonctionnement"],
            ["Fonctionnalités", "/#fonctionnalites"],
            ["Tarifs", "/#tarifs"],
            ["FAQ", "/#faq"],
            ["Démo", "/demo"],
            ["Studio", "/studio"],
            ["Mon compte", "/compte"],
          ].map(([label, href]) => (
            <Link
              key={href}
              href={href}
              onClick={() => setMenuOpen(false)}
              className="block rounded-lg px-3 py-2.5 font-semibold hover:bg-surface2"
            >
              {label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}

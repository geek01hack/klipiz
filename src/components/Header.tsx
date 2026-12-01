import Link from "next/link";

export default function Header() {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-bg/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <Link href="/" className="font-display text-xl font-extrabold tracking-tight">
          Klip<span className="text-accent">iz</span>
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
          <Link href="/login" className="rounded-full border border-border px-3 py-1.5 font-semibold">
            Se connecter
          </Link>
          <Link
            href="/inscription"
            className="rounded-full bg-accent px-3 py-1.5 font-bold text-accentText"
          >
            Commencer gratuitement
          </Link>
        </div>
      </div>
    </header>
  );
}

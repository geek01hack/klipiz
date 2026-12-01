import Link from "next/link";

export default function Header() {
  return (
    <header className="border-b border-gray-200 bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <Link href="/" className="text-xl font-extrabold tracking-tight">
          Klipiz
        </Link>
        <nav className="flex items-center gap-4 text-sm">
          <Link href="/#tarifs">Tarifs</Link>
          <Link href="/#faq">FAQ</Link>
          <Link href="/studio">Studio</Link>
          <Link href="/compte">Mon compte</Link>
          <Link href="/login" className="rounded bg-nuit px-3 py-1.5 font-semibold text-white">
            Se connecter
          </Link>
        </nav>
      </div>
    </header>
  );
}

import Link from "next/link";
import { PLAN_ORDER, PLANS, PACK_ORDER, PACKS, eurLabel } from "../lib/pricing";

// CORRIGÉ : sur /compte, le bouton « Choisir ce plan » renvoyait vers
// /inscription, qui répondait « un compte existe déjà » à un utilisateur
// déjà connecté. Quand onChoose est fourni, le bouton appelle le
// paiement (SasPay) au lieu de renvoyer vers l'inscription.
export default function Pricing({ onChoose }: { onChoose?: (ref: string) => void }) {
  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {PLAN_ORDER.map((id) => {
          const p = PLANS[id];
          return (
            <div
              key={id}
              className={`flex flex-col rounded-[14px] border bg-surface p-5 ${
                p.popular ? "border-accent" : "border-border"
              }`}
            >
              {p.popular && (
                <p className="inline-flex w-fit rounded-full bg-accent px-2.5 py-1 text-xs font-bold text-accentText">
                  ★ Populaire
                </p>
              )}
              <h3 className="mt-2 font-display text-lg font-bold">{p.name}</h3>
              <p className="mt-2 font-display text-3xl font-extrabold">
                {p.priceFcfa === 0 ? "0 FCFA" : `${p.priceFcfa.toLocaleString("fr-FR")} FCFA`}
                {p.id !== "free" && <span className="text-sm font-normal text-dim"> / mois</span>}
              </p>
              {p.priceFcfa > 0 && (
                <p className="text-xs text-dim">{eurLabel(p.priceFcfa)} / mois</p>
              )}
              {p.id === "free" ? (
                <p className="mt-2 text-sm font-semibold text-accent">
                  {p.credits.toLocaleString("fr-FR")} crédits — une seule fois, à l&apos;inscription
                </p>
              ) : (
                <p className="mt-2 text-sm font-semibold text-accent">
                  {p.credits.toLocaleString("fr-FR")} crédits / mois
                </p>
              )}
              <p className="text-xs text-dim">soit {p.minutes} minutes de vidéo</p>
              <p className="mt-1 flex-1 text-sm text-dim">33 crédits = 1 minute de vidéo source.</p>
              {onChoose && p.id !== "free" ? (
                <button
                  onClick={() => onChoose(p.id)}
                  className="mt-4 block w-full rounded-full bg-accent px-4 py-2 text-center text-sm font-bold text-accentText"
                >
                  Choisir ce plan
                </button>
              ) : (
                <Link
                  href="/inscription"
                  className="mt-4 block rounded-full bg-accent px-4 py-2 text-center text-sm font-bold text-accentText"
                >
                  {p.id === "free" ? "Essayer gratuitement" : "Choisir ce plan"}
                </Link>
              )}
            </div>
          );
        })}
      </div>
      <p className="mt-4 text-xs text-dim">
        Le prix à payer est celui en FCFA. L&apos;équivalent en euros est indicatif, au taux de
        1 € = 655,957 FCFA. Aucun prix en dollars.
      </p>
      <p className="mt-2 text-xs text-dim">
        Acheter un plan remplace tes crédits mensuels actuels par ceux du nouveau plan : les
        crédits mensuels restants sont perdus. Tes crédits achetés en pack ne sont pas touchés,
        ils n&apos;expirent jamais.
      </p>

      <h3 className="mt-10 font-display text-lg font-bold">Packs de crédits — quand les crédits sont épuisés</h3>
      <p className="mt-1 text-sm text-dim">
        Passer au plan supérieur, ou acheter un pack. Les crédits achetés n&apos;expirent jamais.
        Les crédits mensuels, eux, se réinitialisent chaque mois. Aucun clip vendu séparément.
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        {PACK_ORDER.map((id) => {
          const pack = PACKS[id];
          return (
            <div key={id} className="rounded-[14px] border border-border bg-surface p-5">
              <h4 className="font-display text-lg font-bold">{pack.name}</h4>
              <p className="mt-2 font-display text-2xl font-extrabold">
                {pack.priceFcfa.toLocaleString("fr-FR")} FCFA
              </p>
              <p className="text-xs text-dim">{eurLabel(pack.priceFcfa)}</p>
              <p className="mt-2 text-sm">
                <span className="font-semibold text-accent">{pack.credits} crédits</span>
                {" — "}
                {pack.minutes} minutes de vidéo.
                <br />
                <strong>N&apos;expire jamais.</strong>
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

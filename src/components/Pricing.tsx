import Link from "next/link";
import { PLAN_ORDER, PLANS, PACK_ORDER, PACKS, eurLabel } from "../lib/pricing";

export default function Pricing() {
  return (
    <div>
      <div className="grid gap-4 md:grid-cols-4">
        {PLAN_ORDER.map((id) => {
          const p = PLANS[id];
          return (
            <div
              key={id}
              className={`rounded-xl border bg-white p-4 ${p.popular ? "border-jaune ring-2 ring-jaune" : "border-gray-200"}`}
            >
              {p.popular && <p className="text-xs font-bold text-yellow-700">★ Populaire</p>}
              <h3 className="mt-1 text-lg font-bold">{p.name}</h3>
              <p className="mt-2 text-2xl font-extrabold">
                {p.priceFcfa === 0 ? "0 FCFA" : `${p.priceFcfa.toLocaleString("fr-FR")} FCFA`}
                <span className="text-sm font-normal text-gray-500"> / mois</span>
              </p>
              {p.priceFcfa > 0 && (
                <p className="text-xs text-gray-500">{eurLabel(p.priceFcfa)} / mois</p>
              )}
              <p className="mt-2 text-sm">
                {p.credits} crédits / mois
                <br />
                soit {p.minutes} minutes de vidéo
              </p>
              <p className="mt-1 text-xs text-gray-500">33 crédits = 1 minute de vidéo source.</p>
              <Link
                href="/inscription"
                className="mt-4 block rounded bg-nuit px-3 py-2 text-center text-sm font-semibold text-white"
              >
                {p.id === "free" ? "Essayer gratuitement" : "Choisir ce plan"}
              </Link>
            </div>
          );
        })}
      </div>

      <h3 className="mt-10 text-lg font-bold">Packs de crédits — quand les crédits sont épuisés</h3>
      <p className="mt-1 text-sm text-gray-600">
        Passer au plan supérieur, ou acheter un pack. Les crédits achetés n&apos;expirent jamais.
        Les crédits mensuels, eux, se réinitialisent chaque mois. Aucun clip vendu séparément.
      </p>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {PACK_ORDER.map((id) => {
          const pack = PACKS[id];
          return (
            <div key={id} className="rounded-xl border border-gray-200 bg-white p-4">
              <h4 className="font-bold">{pack.name}</h4>
              <p className="mt-2 text-xl font-extrabold">
                {pack.priceFcfa.toLocaleString("fr-FR")} FCFA
              </p>
              <p className="text-xs text-gray-500">{eurLabel(pack.priceFcfa)}</p>
              <p className="mt-2 text-sm">
                {pack.credits} crédits — {pack.minutes} minutes de vidéo.
                <br />
                N&apos;expire jamais.
              </p>
            </div>
          );
        })}
      </div>
      <p className="mt-4 text-xs text-gray-500">
        Prix principal en FCFA, équivalent en euros à titre indicatif au taux de 1 € = 655,957 FCFA.
        Aucun prix en dollars.
      </p>
    </div>
  );
}

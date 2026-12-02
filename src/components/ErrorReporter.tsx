// ErrorReporter — envoie les erreurs non gérées du navigateur vers
// /api/error-log (aucun service tiers, aucune donnée personnelle).
// Monté une fois dans le layout. Envoie au maximum 5 rapports par
// chargement de page, pour ne pas spammer la route si une erreur se
// répète en boucle.
"use client";

import { useEffect } from "react";

const MAX_REPORTS_PER_PAGE = 5;

export default function ErrorReporter() {
  useEffect(() => {
    let sent = 0;
    const send = (message: string, stack?: string) => {
      if (sent >= MAX_REPORTS_PER_PAGE) return;
      sent += 1;
      fetch("/api/error-log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "client",
          message,
          url: window.location.pathname,
          stack,
        }),
        // Pas de cookie, pas d'identifiant : la requête ne porte que
        // le message d'erreur et la page où il s'est produit.
        keepalive: true,
      }).catch(() => undefined);
    };
    const onError = (event: ErrorEvent) => {
      send(event.message || "Erreur JavaScript sans message", event.error?.stack);
    };
    const onRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      const message =
        reason instanceof Error ? reason.message : typeof reason === "string" ? reason : "Promesse rejetée sans message";
      send(message, reason instanceof Error ? reason.stack : undefined);
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}

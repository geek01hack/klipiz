// Rate limiting en mémoire (par processus Node).
// Suffisant pour une seule instance (Vercel : un conteneur par région,
// le compteur repart à zéro à chaque redémarrage — acceptable ici :
// l'objectif est de freiner les attaques par force brute, pas de compter
// au robot près). Pour un comptage exact entre instances, il faudrait
// Redis (Upstash) — pas branché pour l'instant.
// Utilisation : checkRateLimit("login:ip:email", 10, 15 * 60 * 1000).

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (bucket.count >= limit) {
    return { allowed: false, retryAfterSeconds: Math.ceil((bucket.resetAt - now) / 1000) };
  }
  bucket.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

/** Réponse 429 en français, avec Retry-After. À retourner telle quelle. */
export function rateLimitResponse(retryAfterSeconds: number) {
  return new Response(
    JSON.stringify({
      error: `Trop de tentatives. Réessaie dans ${retryAfterSeconds} seconde${retryAfterSeconds > 1 ? "s" : ""}.`,
    }),
    { status: 429, headers: { "Content-Type": "application/json", "Retry-After": String(retryAfterSeconds) } },
  );
}

/** IP du client : X-Forwarded-For (Vercel / proxy) puis repli local. */
export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "unknown";
}

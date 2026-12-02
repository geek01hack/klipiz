import type { MetadataRoute } from "next";

const BASE = "https://klipiz.vercel.app";

// Pages publiques de Klipiz. Le studio et Mon compte demandent une
// connexion, mais leurs URL sont publiques : elles sont listées avec
// une priorité basse.
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const pages: { path: string; priority: number; changeFrequency: "weekly" | "monthly" }[] = [
    { path: "/", priority: 1.0, changeFrequency: "weekly" },
    { path: "/demo", priority: 0.8, changeFrequency: "monthly" },
    { path: "/faq", priority: 0.8, changeFrequency: "monthly" },
    { path: "/cgu", priority: 0.5, changeFrequency: "monthly" },
    { path: "/mentions-legales", priority: 0.5, changeFrequency: "monthly" },
    { path: "/contact", priority: 0.5, changeFrequency: "monthly" },
    { path: "/inscription", priority: 0.8, changeFrequency: "monthly" },
    { path: "/login", priority: 0.5, changeFrequency: "monthly" },
    { path: "/studio", priority: 0.5, changeFrequency: "monthly" },
    { path: "/compte", priority: 0.3, changeFrequency: "monthly" },
  ];
  return pages.map((p) => ({
    url: `${BASE}${p.path}`,
    lastModified: now,
    changeFrequency: p.changeFrequency,
    priority: p.priority,
  }));
}

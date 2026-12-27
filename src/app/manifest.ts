import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Fundora — Personal finance, made calm",
    short_name: "Fundora",
    description:
      "A friendly personal finance workspace for tracking income and expenses, planning budgets, and turning savings goals into a game.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#f3f5f1",
    theme_color: "#0f8a63",
    icons: [
      {
        src: "/pwa-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/pwa-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}

import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Dalabilinredning – Offert & fordonsplattform",
    short_name: "Dalabilinredning",
    description: "Offerter, standardofferter, fordonsdatabas och byggnationer",
    start_url: "/",
    display: "standalone",
    background_color: "#0f141c",
    theme_color: "#1b2433",
    lang: "sv",
    icons: [
      { src: "/icon", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}

import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Dala Bilinredning – Offert & fordonsplattform",
    short_name: "Dala Bilinredning",
    description: "Offerter, standardofferter, fordonsdatabas och byggnationer",
    start_url: "/",
    display: "standalone",
    background_color: "#0f141c",
    theme_color: "#1b2433",
    lang: "sv",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}

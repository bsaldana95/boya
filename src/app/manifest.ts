import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Boya — Una ciudad organizada antes de las lluvias",
    short_name: "Boya",
    description:
      "Tu plan familiar, el mapa de ayuda de tu ciudad y las alertas del SMN, en un solo lugar.",
    start_url: "/",
    display: "standalone",
    background_color: "#faf4e8",
    theme_color: "#0e3a5c",
    orientation: "portrait",
    icons: [
      { src: "/iconos/icono-192.png", sizes: "192x192", type: "image/png" },
      { src: "/iconos/icono-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/iconos/icono-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}

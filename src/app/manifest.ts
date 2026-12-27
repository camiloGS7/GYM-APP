import type { MetadataRoute } from "next";
import { COLOR_FONDO, DESCRIPCION, NOMBRE } from "@/lib/marca";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: NOMBRE,
    short_name: NOMBRE,
    description: DESCRIPCION,
    lang: "es",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: COLOR_FONDO,
    theme_color: COLOR_FONDO,
    icons: [
      { src: "/icono-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icono-512.png", sizes: "512x512", type: "image/png" },
      // Android recorta el icono con la forma del teléfono; el dibujo cabe en el centro.
      { src: "/icono-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

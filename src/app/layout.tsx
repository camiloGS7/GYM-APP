import type { Metadata, Viewport } from "next";
import { COLOR_FONDO, DESCRIPCION, NOMBRE } from "@/lib/marca";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: NOMBRE, template: `%s · ${NOMBRE}` },
  description: DESCRIPCION,
  applicationName: NOMBRE,
  appleWebApp: {
    title: NOMBRE,
    // Sin esta imagen, el iPhone muestra una pantalla blanca al abrir la app.
    // Debe medir justo lo que mide la pantalla: 393 x 852 puntos, a 3 píxeles por punto.
    startupImage: {
      url: "/inicio-iphone-15-pro.png",
      media:
        "(device-width: 393px) and (device-height: 852px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
    },
  },
  // Safari convierte en enlaces los números que parecen teléfonos.
  formatDetection: { telephone: false },
  // Es una app personal: que no salga en los buscadores.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  // La página ocupa toda la pantalla y el CSS respeta las zonas seguras con env().
  viewportFit: "cover",
  themeColor: COLOR_FONDO,
  colorScheme: "dark",
};

export default function LayoutRaiz({ children }: LayoutProps<"/">) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}

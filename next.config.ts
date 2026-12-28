import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lo que no cambia se prepara al construir y llega al instante.
  // Lo que depende del día o de la base de datos se calcula en cada visita.
  cacheComponents: true,
  partialPrefetching: true,
  // Sin señal, cambiar de pantalla espera a que vuelva. Si no, saldría la página de error del navegador y
  // se perdería lo que la app tiene en la memoria.
  experimental: { useOffline: true },
  // El botón de Next.js en desarrollo tapa la pestaña Hoy. Los errores se siguen viendo.
  devIndicators: false,
  // No anuncia con qué está hecha la app.
  poweredByHeader: false,
  headers: async () => [
    {
      source: "/:ruta*",
      headers: [
        // Ninguna otra página puede mostrar la app por dentro para que toques sus botones sin saberlo.
        { key: "X-Frame-Options", value: "DENY" },
        // El navegador respeta el tipo de cada archivo en vez de adivinarlo.
        { key: "X-Content-Type-Options", value: "nosniff" },
        // Al salir hacia otra página, no le cuenta de cuál vienes.
        { key: "Referrer-Policy", value: "same-origin" },
      ],
    },
  ],
};

export default nextConfig;

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lo que no cambia se prepara al construir y llega al instante.
  // Lo que depende del día o de la base de datos se calcula en cada visita.
  cacheComponents: true,
  partialPrefetching: true,
  // El botón de Next.js en desarrollo tapa la pestaña Hoy. Los errores se siguen viendo.
  devIndicators: false,
};

export default nextConfig;

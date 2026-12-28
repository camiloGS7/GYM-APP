"use client";

import { PantallaFallo } from "./pantalla-fallo";

// Next.js la muestra en lugar de la pantalla que falló. Las pestañas siguen ahí. El detalle del error queda en
// el registro del servidor, no aquí.
export default function ErrorDePantalla({ retry }: { retry: () => void }) {
  return <PantallaFallo alReintentar={() => retry()} />;
}

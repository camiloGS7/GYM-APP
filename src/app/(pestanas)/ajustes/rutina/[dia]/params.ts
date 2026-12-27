import { notFound } from "next/navigation";
import { RUTAS } from "@/lib/rutina";

// Los siete días se conocen de antemano, así que sus pantallas se preparan al construir la app.
export function losSieteDias() {
  return RUTAS.map((dia) => ({ dia }));
}

export async function leerDia(params: Promise<{ dia: string }>) {
  const posicion = RUTAS.indexOf((await params).dia);
  if (posicion < 0) notFound();
  return posicion + 1;
}

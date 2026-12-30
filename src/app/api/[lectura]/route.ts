import { notFound } from "next/navigation";
import { leerAjustes } from "@/servidor/ajustes";
import { leerHoy } from "@/servidor/cuaderno";
import { leerHistorial } from "@/servidor/historial";
import { leerProgreso } from "@/servidor/progreso";
import { exigirSesion } from "@/servidor/sesion";

const LECTURAS = { hoy: leerHoy, historial: leerHistorial, progreso: leerProgreso, ajustes: leerAjustes };

// Lo mismo que recibe cada pestaña al abrirla. El teléfono lo pide por aquí para ponerla al día sin recargarla.
export async function GET(_: Request, { params }: RouteContext<"/api/[lectura]">) {
  const usuario = await exigirSesion();
  const { lectura } = await params;
  if (!Object.hasOwn(LECTURAS, lectura)) notFound();
  const datos = await LECTURAS[lectura as keyof typeof LECTURAS](usuario);
  // Es tuyo y cambia: que nadie guarde una copia en el camino
  return Response.json(datos, { headers: { "cache-control": "private, no-store" } });
}

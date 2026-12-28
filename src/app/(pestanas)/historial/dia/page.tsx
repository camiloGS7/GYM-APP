import type { Metadata } from "next";
import { esFecha } from "@/lib/fechas";
import { leerDia } from "@/servidor/historial";
import { PantallaDia } from "./pantalla-dia";

export const metadata: Metadata = { title: "Detalle del día" };

type Props = PageProps<"/historial/dia">;

// No espera la lectura, para que la fecha y lo que tocaba aparezcan al instante.
export default function PaginaDia({ searchParams }: Props) {
  return <PantallaDia lectura={leer(searchParams)} />;
}

async function leer(searchParams: Props["searchParams"]) {
  const fecha = String((await searchParams).fecha);
  return esFecha(fecha) ? leerDia(fecha) : null;
}

import type { Metadata } from "next";
import { esFecha } from "@/lib/fechas";
import { leerFalta } from "@/servidor/historial";
import { Registrar } from "./registrar";

export const metadata: Metadata = { title: "Registrar entrenamiento" };

type Props = PageProps<"/historial/registrar">;

export default function PaginaRegistrar({ searchParams }: Props) {
  return <Registrar lectura={leer(searchParams)} />;
}

async function leer(searchParams: Props["searchParams"]) {
  const fecha = String((await searchParams).fecha);
  return esFecha(fecha) ? leerFalta(fecha) : null;
}

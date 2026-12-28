import { Suspense } from "react";
import type { Metadata } from "next";
import { conMayuscula, nombreDelDia } from "@/lib/formato";
import { CargandoSeccion } from "../../../cargando-seccion";
import { PantallaDia } from "./pantalla-dia";
import { leerDia, losSieteDias } from "./params";

type Props = PageProps<"/ajustes/rutina/[dia]">;

export const generateStaticParams = losSieteDias;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: conMayuscula(nombreDelDia(await leerDia(params))) };
}

// Lo que depende de la dirección va dentro de un <Suspense>. Así Next precarga la pantalla antes de
// que la toques y no hay que esperar al servidor.
export default function PaginaDia({ params }: Props) {
  return (
    <Suspense fallback={<CargandoSeccion />}>
      <ElDia params={params} />
    </Suspense>
  );
}

async function ElDia({ params }: Pick<Props, "params">) {
  return <PantallaDia diaSemana={await leerDia(params)} />;
}

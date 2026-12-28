import { Suspense } from "react";
import type { Metadata } from "next";
import { CargandoSeccion } from "../../../../cargando-seccion";
import { leerDia, losSieteDias } from "../params";
import { NuevoParaElDia } from "./nuevo-para-el-dia";

type Props = PageProps<"/ajustes/rutina/[dia]/nuevo">;

export const metadata: Metadata = { title: "Nuevo ejercicio" };

export const generateStaticParams = losSieteDias;

export default function PaginaNuevoParaElDia({ params }: Props) {
  return (
    <Suspense fallback={<CargandoSeccion />}>
      <Nuevo params={params} />
    </Suspense>
  );
}

async function Nuevo({ params }: Pick<Props, "params">) {
  return <NuevoParaElDia diaSemana={await leerDia(params)} />;
}

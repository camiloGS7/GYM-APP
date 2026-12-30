import { Suspense } from "react";
import type { Metadata } from "next";
import { leerHoy } from "@/servidor/cuaderno";
import { exigirSesion } from "@/servidor/sesion";
import { EsqueletoHoy } from "./esqueleto-hoy";
import { Dia } from "./hoy-en-curso";
import { Llegada } from "./llegada";

export const metadata: Metadata = { title: "Hoy" };

// El marco llega al instante; lo que depende de la base entra en cuanto responde. Si ya habías abierto Hoy en este
// navegador, mientras tanto ves la copia.
export default function PaginaHoy() {
  return (
    <Llegada lectura="hoy" datos={exigirSesion().then(leerHoy)}>
      <Suspense fallback={<EsqueletoHoy />}>
        <Dia />
      </Suspense>
    </Llegada>
  );
}

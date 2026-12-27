import { Suspense } from "react";
import type { Metadata } from "next";
import { EstadoVacio } from "@/componentes/estado-vacio";
import { leerHoy } from "@/servidor/hoy";
import { CargandoHoy } from "./cargando-hoy";
import { HoyEnCurso } from "./hoy-en-curso";

export const metadata: Metadata = { title: "Hoy" };

// El marco llega al instante; lo que depende de la base entra en cuanto responde.
export default function PaginaHoy() {
  return (
    <Suspense fallback={<CargandoHoy />}>
      <Contenido />
    </Suspense>
  );
}

async function Contenido() {
  const hoy = await leerHoy();
  if (hoy) return <HoyEnCurso hoy={hoy} />;

  return (
    <main className="pantalla">
      <h1>Hoy</h1>
      <EstadoVacio icono="calendario" titulo="Aún no tienes rutina">
        Cuando la tengas, aquí verás qué toca cada día.
      </EstadoVacio>
    </main>
  );
}

import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { EstadoVacio } from "@/componentes/estado-vacio";
import { abrirCuaderno } from "@/servidor/cuaderno";
import { CargandoHoy, HoySinRespuesta } from "./cargando-hoy";
import { LlegoHoy } from "./hoy-en-curso";
import { Saludo } from "./marco-dia";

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
  const abierto = await abrirCuaderno();
  if (!abierto) return <HoySinRespuesta />;
  const { usuario, cuaderno } = abierto;
  if (cuaderno) return <LlegoHoy cuaderno={cuaderno} />;

  return (
    <main className="pantalla">
      <header>
        <Saludo nombre={usuario.nombre} />
        <h1>Hoy</h1>
      </header>
      <EstadoVacio
        icono="calendario"
        titulo="Aún no tienes rutina"
        accion={
          <Link href="/ajustes/rutina" className="boton pulsable">
            Crear mi rutina
          </Link>
        }
      >
        Elige qué días entrenas y con qué ejercicios. Aquí verás qué toca cada día.
      </EstadoVacio>
    </main>
  );
}

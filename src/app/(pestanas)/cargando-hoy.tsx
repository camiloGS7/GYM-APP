"use client";

import { useRouter } from "next/navigation";
import estilos from "./esqueleto-dia.module.css";
import { CabeceraCargando, ColumnasCargando } from "./esqueleto-dia";
import { HoyEnCurso } from "./hoy-en-curso";
import { useLlegada } from "./llegada";
import { useMemoria } from "./memoria";
import { PantallaFallo } from "./pantalla-fallo";

// Lo que se ve mientras responde la base. Si ya habías abierto Hoy en este navegador, es lo último que se sabe, así
// que aparece al instante. Si no, es un esqueleto con la misma forma.
export function CargandoHoy() {
  const { cuaderno } = useMemoria();
  return cuaderno ? <HoyEnCurso llegado={cuaderno} /> : <Esqueleto />;
}

// La base falló. Si hay una copia, se queda.
export function HoySinRespuesta() {
  const { cuaderno, respuesta } = useMemoria();
  const router = useRouter();
  useLlegada(undefined);
  if (respuesta === "espera" || cuaderno) return <CargandoHoy />;
  return <PantallaFallo alReintentar={() => router.refresh()} />;
}

function Esqueleto() {
  return (
    <main className="pantalla cargando" aria-busy="true">
      <h1 className="oculto">Cargando tu día</h1>
      <CabeceraCargando />
      <ColumnasCargando>
        <div className={`${estilos.ejercicios} tarjeta`} />
      </ColumnasCargando>
    </main>
  );
}

"use client";

import estilos from "./esqueleto-dia.module.css";
import { CabeceraCargando, ColumnasCargando } from "./esqueleto-dia";
import { HoyEnCurso } from "./hoy-en-curso";
import { useMemoria } from "./memoria";

// Lo que se ve mientras responde la base. Si ya habías abierto Hoy, es lo último que llegó,
// así que volver a la pestaña es instantáneo. Si no, es un esqueleto con la misma forma.
export function CargandoHoy() {
  const { hoy } = useMemoria();
  return hoy ? <HoyEnCurso hoy={hoy} /> : <Esqueleto />;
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

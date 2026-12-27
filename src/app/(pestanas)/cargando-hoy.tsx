"use client";

import estilos from "./cargando-hoy.module.css";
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
    <main className={`${estilos.cargando} pantalla`} aria-busy="true">
      <h1 className="oculto">Cargando tu día</h1>
      <div className={estilos.cabecera}>
        <div className={estilos.textos}>
          <span />
          <span />
          <span />
          <span />
        </div>
        <div className={estilos.semana}>
          {Array.from({ length: 7 }, (_, i) => (
            <span key={i} />
          ))}
        </div>
      </div>
      <div className={estilos.columnas}>
        <div className="tarjeta" />
        <div className="tarjeta solo-escritorio" />
      </div>
    </main>
  );
}

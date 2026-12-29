import type { ReactNode } from "react";
import { AguaCargando } from "./agua";
import marco from "./marco-dia.module.css";
import estilos from "./esqueleto-dia.module.css";

// El marco del día mientras llegan los datos. Cada pieza mide lo mismo que la que reemplaza, para que
// nada salte.
export function CabeceraCargando() {
  return (
    <div className={estilos.cabecera}>
      <div className={estilos.textos}>
        <span />
        <span />
        <span />
        <span className="solo-telefono" />
      </div>
      <div className={estilos.semana}>
        {Array.from({ length: 7 }, (_, i) => (
          <span key={i} />
        ))}
      </div>
    </div>
  );
}

export function ColumnasCargando({ claseAgua, children }: { claseAgua?: string; children: ReactNode }) {
  return (
    <div className={marco.columnas}>
      {children}
      <div className={marco.derecha}>
        <div className={claseAgua}>
          <AguaCargando />
        </div>
        <div className={`${estilos.racha} tarjeta solo-escritorio`} />
      </div>
    </div>
  );
}

import { CabeceraCargando, ColumnasCargando } from "../esqueleto-dia";
import marco from "./pantalla-entrenamiento.module.css";
import estilos from "./esqueleto.module.css";

// Lo que se ve mientras la base dice si tienes un entrenamiento a medias.
export function Esqueleto() {
  return (
    <main className={`${marco.pantalla} pantalla cargando`} aria-busy="true">
      <h1 className="oculto">Cargando tu entrenamiento</h1>
      <div className="solo-escritorio">
        <CabeceraCargando />
      </div>
      <ColumnasCargando claseAgua="solo-escritorio">
        <div className={`${marco.sesion} ${estilos.sesion}`}>
          <div className={estilos.series}>
            <span />
            <span />
            <span />
            <span />
          </div>
          <div className={estilos.panel} />
        </div>
      </ColumnasCargando>
    </main>
  );
}

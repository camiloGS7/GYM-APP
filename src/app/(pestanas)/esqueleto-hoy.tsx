import estilos from "./esqueleto-dia.module.css";
import { CabeceraCargando, ColumnasCargando } from "./esqueleto-dia";

// Lo que se ve la primera vez que abres la app en un navegador, mientras responde la base.
export function EsqueletoHoy() {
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

"use client";

import { EstadoVacio } from "@/componentes/estado-vacio";

// Lo que se ve si una pantalla no se puede cargar, por ejemplo porque la base no responde.
export function PantallaFallo({ alReintentar }: { alReintentar: () => void }) {
  return (
    <main className="pantalla">
      <h1>Algo falló</h1>
      <EstadoVacio
        icono="recargar"
        titulo="No se pudo cargar esta pantalla"
        accion={
          <button type="button" className="boton pulsable" onClick={alReintentar}>
            Intentar de nuevo
          </button>
        }
      >
        Lo que ya está guardado sigue ahí. Espera un momento e inténtalo de nuevo.
      </EstadoVacio>
    </main>
  );
}

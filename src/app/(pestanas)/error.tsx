"use client";

import { EstadoVacio } from "@/componentes/estado-vacio";

// Aparece si una pantalla falla, por ejemplo porque la base no responde. Las pestañas siguen ahí.
// El detalle del error queda en el registro del servidor, no aquí.
export default function ErrorDePantalla({ retry }: { retry: () => void }) {
  return (
    <main className="pantalla">
      <h1>Algo falló</h1>
      <EstadoVacio
        icono="recargar"
        titulo="No se pudo cargar esta pantalla"
        accion={
          <button type="button" className="boton pulsable" onClick={() => retry()}>
            Intentar de nuevo
          </button>
        }
      >
        Lo que ya está guardado sigue ahí. Espera un momento e inténtalo de nuevo.
      </EstadoVacio>
    </main>
  );
}

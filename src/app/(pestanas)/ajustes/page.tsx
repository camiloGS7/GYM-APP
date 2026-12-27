import type { Metadata } from "next";
import { EstadoVacio } from "@/componentes/estado-vacio";
import { CerrarSesion } from "./cerrar-sesion";

export const metadata: Metadata = { title: "Ajustes" };

export default function PaginaAjustes() {
  return (
    <main className="pantalla">
      <h1>Ajustes</h1>
      <EstadoVacio icono="ajustes" titulo="Aquí editarás tu rutina">
        Los días, los ejercicios y sus series.
      </EstadoVacio>
      <section className="tarjeta">
        <h2>App en construcción</h2>
        <p className="apoyo">
          Las series que confirmes todavía no se guardan: se pierden al recargar la página.
        </p>
      </section>
      <CerrarSesion />
    </main>
  );
}

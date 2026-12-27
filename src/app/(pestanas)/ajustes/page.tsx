import type { Metadata } from "next";
import { EstadoVacio } from "@/componentes/estado-vacio";

export const metadata: Metadata = { title: "Ajustes" };

export default function PaginaAjustes() {
  return (
    <main className="pantalla">
      <h1>Ajustes</h1>
      <EstadoVacio icono="ajustes" titulo="Aún no hay nada que ajustar">
        Aquí editarás tu rutina semanal y tus ejercicios.
      </EstadoVacio>
      <section className="tarjeta">
        <h2>App en construcción</h2>
        <p className="apoyo">
          Las series que confirmes todavía no se guardan: se pierden al recargar la página.
        </p>
      </section>
    </main>
  );
}

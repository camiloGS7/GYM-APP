import type { Metadata } from "next";
import { EstadoVacio } from "@/componentes/estado-vacio";

export const metadata: Metadata = { title: "Historial" };

export default function PaginaHistorial() {
  return (
    <main className="pantalla">
      <h1>Historial</h1>
      <EstadoVacio icono="calendario" titulo="Aún no hay entrenamientos">
        Los días que entrenes quedarán marcados en un calendario.
      </EstadoVacio>
    </main>
  );
}

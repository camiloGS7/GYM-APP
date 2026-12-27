import type { Metadata } from "next";
import Link from "next/link";
import estilos from "./not-found.module.css";

export const metadata: Metadata = { title: "Página no encontrada" };

export default function PaginaNoEncontrada() {
  return (
    <main className={estilos.pagina}>
      <h1>Esta página no existe</h1>
      <Link href="/" className="boton pulsable">
        Volver a Hoy
      </Link>
    </main>
  );
}

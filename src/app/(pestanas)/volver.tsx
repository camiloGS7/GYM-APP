"use client";

import { useCallback, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icono } from "@/componentes/icono";
import estilos from "./secciones.module.css";

// Si la pantalla a la que vas es de donde vienes, retrocede en vez de abrirla otra vez. Así, deslizar
// desde el borde del iPhone no te devuelve a lo que acabas de cerrar.
export function useVolver() {
  const router = useRouter();
  return useCallback((ruta: string) => (vienesDe(ruta) ? router.back() : router.replace(ruta)), [router]);
}

// Retroceder a una pantalla de otra carga de la página perdería lo que no has guardado, así que esa no
// cuenta. Pasa, por ejemplo, al publicar otra versión con la app abierta.
function vienesDe(ruta: string) {
  const historial = window.navigation as Navigation | undefined; // los navegadores viejos no lo tienen
  const actual = historial?.currentEntry?.index ?? 0;
  const anterior = historial?.entries()[actual - 1];
  if (!anterior?.sameDocument || !anterior.url) return false;
  const { pathname, search } = new URL(anterior.url);
  return pathname + search === ruta;
}

type Props = { a: string; alSalir?: () => void; soloTelefono?: boolean; children: ReactNode };

export function Volver({ a, alSalir, soloTelefono, children }: Props) {
  const volver = useVolver();
  return (
    <Link
      href={a}
      className={`${estilos.volver} pulsable ${soloTelefono ? "solo-telefono" : ""}`}
      onNavigate={(evento) => {
        evento.preventDefault();
        alSalir?.();
        volver(a);
      }}
    >
      <Icono nombre="izquierda" grosor={2.5} />
      {children}
    </Link>
  );
}

"use client";

import type { CSSProperties } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NOMBRE } from "@/lib/marca";
import { Icono, type NombreIcono } from "./icono";
import estilos from "./navegacion.module.css";

type Pestana = { ruta: "/" | `/${string}`; nombre: string; icono: NombreIcono };

const PESTANAS: Pestana[] = [
  { ruta: "/", nombre: "Hoy", icono: "pesa" },
  { ruta: "/historial", nombre: "Historial", icono: "calendario" },
  { ruta: "/progreso", nombre: "Progreso", icono: "progreso" },
  { ruta: "/ajustes", nombre: "Ajustes", icono: "ajustes" },
];

function estaEn(rutaActual: string, ruta: string) {
  return rutaActual === ruta || (ruta !== "/" && rutaActual.startsWith(`${ruta}/`));
}

// Barra inferior en el teléfono y barra lateral desde 1024 px. Es la misma lista: cambia el CSS.
export function Navegacion() {
  const rutaActual = usePathname();
  // Entrenar es parte de Hoy. En el teléfono ocupa toda la pantalla y la barra se esconde.
  const entrenando = rutaActual === "/entrenamiento";
  const activa = PESTANAS.findIndex(({ ruta }) => estaEn(entrenando ? "/" : rutaActual, ruta));

  return (
    <nav className={`${estilos.barra} ${entrenando ? "solo-escritorio" : ""}`} aria-label="Secciones">
      <div className={estilos.marca}>
        <span className={estilos.logo}>
          <Icono nombre="pesa" lado={26} grosor={2.5} />
        </span>
        {NOMBRE}
      </div>
      <div
        className={estilos.pestanas}
        style={{ "--activa": activa, "--total": PESTANAS.length } as CSSProperties}
      >
        <ul className={estilos.lista}>
          {PESTANAS.map((pestana, i) => (
            <li key={pestana.ruta}>
              <Link
                href={pestana.ruta}
                className={`${estilos.pestana} pulsable`}
                aria-current={i === activa ? "page" : undefined}
              >
                <Icono nombre={pestana.icono} />
                {pestana.nombre}
              </Link>
            </li>
          ))}
        </ul>
        <span className={estilos.indicador} aria-hidden="true" />
      </div>
    </nav>
  );
}

"use client";

import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { Icono, type NombreIcono } from "@/componentes/icono";
import { plural } from "@/lib/formato";
import { MarcoSecciones } from "../marco-secciones";
import estilos from "../secciones.module.css";
import { CerrarSesion } from "./cerrar-sesion";
import { useAjustes, type Ajustes } from "./datos";

type Seccion = { nombre: string; titulo: string; icono: NombreIcono; contar: (ajustes: Ajustes) => string };

const SECCIONES: Seccion[] = [
  {
    nombre: "rutina",
    titulo: "Rutina semanal",
    icono: "calendario",
    contar: ({ semana }) => plural(semana.filter(({ esDescanso }) => !esDescanso).length, "día"),
  },
  {
    nombre: "ejercicios",
    titulo: "Ejercicios",
    icono: "pesa",
    contar: ({ catalogo }) => `${catalogo.filter(({ archivado }) => !archivado).length}`,
  },
];

// En escritorio, "/ajustes" ya muestra la rutina, que es la primera sección.
export function Marco({ esDesarrollo, children }: { esDesarrollo: boolean; children: ReactNode }) {
  const seccion = useSelectedLayoutSegment(); // null en "/ajustes"
  const Titulo = seccion === null ? "h1" : "p"; // cada pantalla tiene un solo título principal

  const menu = (
    <div className={estilos.menu}>
      <Titulo className={estilos.titulo}>Ajustes</Titulo>
      <nav aria-label="Ajustes">
        <h2 className={estilos.grupo}>Entrenamiento</h2>
        <ul className={estilos.lista}>
          {SECCIONES.map(({ nombre, titulo, icono, contar }) => (
            <li key={nombre}>
              <Link
                href={`/ajustes/${nombre}`}
                className={`${estilos.fila} pulsable`}
                aria-current={nombre === seccion ? "page" : undefined}
                data-abierta={nombre === (seccion ?? SECCIONES[0].nombre) || undefined}
              >
                <Icono nombre={icono} />
                <span className={estilos.textos}>{titulo}</span>
                <Suspense>
                  <Cuenta contar={contar} />
                </Suspense>
                <Icono nombre="derecha" lado={20} />
              </Link>
            </li>
          ))}
        </ul>
        {esDesarrollo && (
          <p className={estilos.nota}>
            Estás en la base de desarrollo. Lo que guardes aquí no llega a la app publicada.
          </p>
        )}
      </nav>
      <CerrarSesion />
    </div>
  );

  return <MarcoSecciones menu={menu}>{children}</MarcoSecciones>;
}

function Cuenta({ contar }: Pick<Seccion, "contar">) {
  return <span className={estilos.cuenta}>{contar(useAjustes())}</span>;
}

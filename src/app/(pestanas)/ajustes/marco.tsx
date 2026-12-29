"use client";

import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { Icono, type NombreIcono } from "@/componentes/icono";
import { escribirNumero, plural } from "@/lib/formato";
import { MarcoSecciones } from "../marco-secciones";
import estilos from "../secciones.module.css";
import { CerrarSesion } from "./cerrar-sesion";
import { useAjustes, type Ajustes } from "./datos";

type Seccion = { nombre: string; titulo: string; icono: NombreIcono; contar: (ajustes: Ajustes) => string };

const GRUPOS: { titulo: string; secciones: Seccion[] }[] = [
  {
    titulo: "Entrenamiento",
    secciones: [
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
    ],
  },
  {
    titulo: "Día a día",
    secciones: [
      {
        nombre: "agua",
        titulo: "Agua",
        icono: "gota",
        contar: ({ agua }) => `${escribirNumero(agua.metaEntreno)} ml`,
      },
    ],
  },
];

// En escritorio, "/ajustes" ya muestra la rutina.
export function Marco({ esDesarrollo, children }: { esDesarrollo: boolean; children: ReactNode }) {
  const seccion = useSelectedLayoutSegment(); // null en "/ajustes"
  const Titulo = seccion === null ? "h1" : "p"; // cada pantalla tiene un solo título principal

  const menu = (
    <div className={estilos.menu}>
      <Titulo className={estilos.titulo}>Ajustes</Titulo>
      <nav aria-label="Ajustes" className={estilos.menu}>
        {GRUPOS.map((grupo) => (
          <div key={grupo.titulo}>
            <h2 className={estilos.grupo}>{grupo.titulo}</h2>
            <ul className={estilos.lista}>
              {grupo.secciones.map(({ nombre, titulo, icono, contar }) => (
                <li key={nombre}>
                  <Link
                    href={`/ajustes/${nombre}`}
                    className={`${estilos.fila} pulsable`}
                    aria-current={nombre === seccion ? "page" : undefined}
                    data-abierta={nombre === (seccion ?? "rutina") || undefined}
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
          </div>
        ))}
      </nav>
      <CerrarSesion />
      {esDesarrollo && (
        <p className="apoyo">Estás en la base de desarrollo. Lo que guardes aquí no llega a la app publicada.</p>
      )}
    </div>
  );

  return <MarcoSecciones menu={menu}>{children}</MarcoSecciones>;
}

function Cuenta({ contar }: Pick<Seccion, "contar">) {
  return <span className={estilos.cuenta}>{contar(useAjustes())}</span>;
}

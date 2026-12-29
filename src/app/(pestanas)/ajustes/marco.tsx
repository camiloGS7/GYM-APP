"use client";

import { Suspense, use, type ReactNode } from "react";
import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { Icono, type NombreIcono } from "@/componentes/icono";
import { escribirHora, escribirNumero, plural } from "@/lib/formato";
import { MarcoSecciones } from "../marco-secciones";
import estilos from "../secciones.module.css";
import { CerrarSesion } from "./cerrar-sesion";
import { useAjustes } from "./datos";

// "Cuenta" es lo que se lee a la derecha, un adelanto de lo que hay dentro.
type Seccion = { nombre: string; titulo: string; icono: NombreIcono; Cuenta?: () => string };

const GRUPOS: { titulo: string; secciones: Seccion[] }[] = [
  {
    titulo: "Entrenamiento",
    secciones: [
      {
        nombre: "rutina",
        titulo: "Rutina semanal",
        icono: "calendario",
        Cuenta: () => plural(useAjustes().semana.filter(({ esDescanso }) => !esDescanso).length, "día"),
      },
      {
        nombre: "ejercicios",
        titulo: "Ejercicios",
        icono: "pesa",
        Cuenta: () => `${useAjustes().catalogo.filter(({ archivado }) => !archivado).length}`,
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
        Cuenta: () => `${escribirNumero(useAjustes().agua.metaEntreno)} ml`,
      },
      {
        nombre: "avisos",
        titulo: "Avisos",
        icono: "campana",
        Cuenta() {
          const { activo, ajustes } = use(useAjustes().avisos);
          if (!activo) return "Sin activar"; // en este dispositivo
          if (ajustes.entreno) return escribirHora(ajustes.entrenoHora);
          return ajustes.agua ? "Solo agua" : "Apagados";
        },
      },
    ],
  },
  {
    titulo: "Tus datos",
    secciones: [{ nombre: "exportar", titulo: "Exportar a CSV", icono: "descargar" }],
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
              {grupo.secciones.map(({ nombre, titulo, icono, Cuenta }) => (
                <li key={nombre}>
                  <Link
                    href={`/ajustes/${nombre}`}
                    className={`${estilos.fila} pulsable`}
                    aria-current={nombre === seccion ? "page" : undefined}
                    data-abierta={nombre === (seccion ?? "rutina") || undefined}
                  >
                    <Icono nombre={icono} />
                    <span className={estilos.textos}>{titulo}</span>
                    {Cuenta && (
                      <Suspense>
                        <span className={estilos.cuenta}>
                          <Cuenta />
                        </span>
                      </Suspense>
                    )}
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

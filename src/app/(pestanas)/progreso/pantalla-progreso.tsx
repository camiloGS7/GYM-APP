"use client";

import { Suspense, use, useState } from "react";
import { useAlSalir } from "@/componentes/al-salir";
import { Segmentos } from "@/componentes/segmentos";
import type { Fecha } from "@/lib/fechas";
import { conLoDeAqui, ejercicioInicial, type Progreso } from "@/lib/progreso";
import { AvisoSinConexion } from "../aviso";
import { useActualizarAlGuardar, useActualizarAlVolver } from "../llegada";
import { useMemoria } from "../memoria";
import { PanelCuerpo } from "./cuerpo";
import { PanelEjercicios } from "./ejercicios";
import estilos from "./progreso.module.css";
import { PanelSemana } from "./semana";

const VISTAS = [
  { valor: "ejercicios", texto: "Ejercicios" },
  { valor: "semana", texto: "Semana" },
  { valor: "cuerpo", texto: "Cuerpo" },
] as const;

type Vista = (typeof VISTAS)[number]["valor"];

// En el teléfono se ve una de las tres partes. En escritorio caben todas.
export function PantallaProgreso({ lectura }: { lectura: Promise<Progreso> }) {
  const [vista, setVista] = useState<Vista>("ejercicios");
  const [mirada, setMirada] = useState<Fecha | null>(null); // la fecha que señalas en una gráfica
  useAlSalir(() => setMirada(null));
  useActualizarAlVolver();

  function cambiarVista(nueva: Vista) {
    setVista(nueva);
    setMirada(null);
  }

  return (
    <main className="pantalla">
      <h1>Progreso</h1>
      <AvisoSinConexion />
      <Segmentos
        nombre="Qué quieres ver"
        opciones={[...VISTAS]}
        elegida={vista}
        alElegir={cambiarVista}
        className="solo-telefono"
      />
      <Suspense fallback={<div className={`${estilos.cargando} cargando`} />}>
        <Paneles lectura={lectura} vista={vista} mirada={mirada} alMirar={setMirada} />
      </Suspense>
    </main>
  );
}

type PropsPaneles = Pick<PropsPanel, "mirada" | "alMirar"> & { lectura: Promise<Progreso>; vista: Vista };

function Paneles({ lectura, vista, mirada, alMirar }: PropsPaneles) {
  const { enCurso, cola } = useMemoria();
  const progreso = conLoDeAqui(use(lectura), enCurso, cola);
  useActualizarAlGuardar(progreso);

  // Todas las gráficas comparten el ejercicio y la fecha que señalas.
  const [elegido, setElegido] = useState<string | null>(null);
  const { ejercicios, esEjemplo } = progreso;
  const ejercicio = ejercicios.find(({ id }) => id === elegido) ?? ejercicioInicial(ejercicios);
  function elegir(id: string) {
    setElegido(id);
    alMirar(null);
  }
  const comun = { progreso, ejercicio, alElegir: elegir, mirada, alMirar };
  const clase = (una: Vista) => `${estilos.panel} ${una === vista ? "" : "solo-escritorio"}`;

  return (
    <>
      {esEjemplo && <p className="apoyo">Incluye datos de ejemplo.</p>}
      <div className={estilos.paneles}>
        <PanelEjercicios className={clase("ejercicios")} {...comun} />
        <div className={estilos.derecha}>
          <PanelSemana className={clase("semana")} progreso={progreso} />
          <PanelCuerpo className={clase("cuerpo")} {...comun} />
        </div>
      </div>
    </>
  );
}

export type PropsPanel = {
  className: string;
  progreso: Progreso;
  ejercicio: Progreso["ejercicios"][number] | undefined; // ninguno si aún no has entrenado
  alElegir: (id: string) => void;
  mirada: Fecha | null;
  alMirar: (fecha: Fecha | null) => void;
};

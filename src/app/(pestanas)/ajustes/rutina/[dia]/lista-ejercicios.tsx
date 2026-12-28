"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
// "motion/react" descarga aparte lo de arrastrar y, si la página se abre aquí, las filas quedan sin
// registrar y no se pueden ordenar. Esta entrada lo trae todo de una vez.
import { MotionConfig, Reorder, useDragControls } from "motion/react-sync";
import { useAlSalir } from "@/componentes/al-salir";
import { Icono } from "@/componentes/icono";
import { escribirMeta, nombreDelDia } from "@/lib/formato";
import type { EjercicioDelDia, Objetivo } from "@/lib/rutina";
import estilos from "../../../secciones.module.css";
import { CamposObjetivo } from "../objetivo";
import propios from "../rutina.module.css";
import { useDia } from "../usar-dia";

type Props = { diaSemana: number; alQuitar: (ejercicioId: string) => void };

// Los ejercicios del día, en orden. Al tocar uno se abren sus series y repeticiones.
export function ListaEjercicios({ diaSemana, alQuitar }: Props) {
  const { ahora, ejercicioDe, cambiar } = useDia(diaSemana);
  const { ejercicios } = ahora;
  const [abierto, setAbierto] = useState<string | null>(null);
  const [anuncio, setAnuncio] = useState("");
  const ids = ejercicios.map(({ ejercicioId }) => ejercicioId);

  useAlSalir(() => setAbierto(null));

  function ordenar(nuevos: string[]) {
    cambiar({ ejercicios: nuevos.map((id) => ejercicios.find(({ ejercicioId }) => ejercicioId === id)!) });
  }

  function mover(desde: number, hasta: number) {
    if (hasta < 0 || hasta >= ids.length) return;
    ordenar(ids.toSpliced(desde, 1).toSpliced(hasta, 0, ids[desde]));
    setAnuncio(`${ejercicioDe(ids[desde]).nombre}, puesto ${hasta + 1} de ${ids.length}`);
  }

  return (
    <MotionConfig reducedMotion="user">
      <Reorder.Group axis="y" values={ids} onReorder={ordenar} className={estilos.lista}>
        {ejercicios.map((ejercicio, i) => {
          const { ejercicioId } = ejercicio;
          return (
            <Renglon
              key={ejercicioId}
              ejercicio={ejercicio}
              nombre={ejercicioDe(ejercicioId).nombre}
              puesto={i}
              unico={ids.length === 1}
              dia={nombreDelDia(diaSemana)}
              abierto={abierto === ejercicioId}
              alAbrir={() => setAbierto(abierto === ejercicioId ? null : ejercicioId)}
              alCambiar={(parte) => cambiar({ ejercicios: ejercicios.with(i, { ...ejercicio, ...parte }) })}
              alMover={(pasos) => mover(i, i + pasos)}
              alQuitar={() => alQuitar(ejercicioId)}
            />
          );
        })}
      </Reorder.Group>
      <p role="status" className="oculto">
        {anuncio}
      </p>
    </MotionConfig>
  );
}

type PropsRenglon = {
  ejercicio: EjercicioDelDia;
  nombre: string;
  puesto: number;
  unico: boolean;
  dia: string;
  abierto: boolean;
  alAbrir: () => void;
  alCambiar: (parte: Partial<Objetivo>) => void;
  alMover: (pasos: 1 | -1) => void;
  alQuitar: () => void;
};

function Renglon(props: PropsRenglon) {
  const { ejercicio, nombre, puesto, unico, dia, abierto, alAbrir, alCambiar, alMover, alQuitar } = props;
  const arrastre = useDragControls();
  const arrastrado = useRef(false);
  const id = useId();
  const primero = puesto === 0;

  function alTeclear(evento: KeyboardEvent) {
    if (evento.key !== "ArrowUp" && evento.key !== "ArrowDown") return;
    evento.preventDefault(); // que la página no se desplace
    alMover(evento.key === "ArrowUp" ? -1 : 1);
  }

  return (
    <Reorder.Item
      value={ejercicio.ejercicioId}
      layout="position"
      className={propios.renglon}
      tabIndex={undefined} // con el teclado se mueve desde el botón, no desde la fila entera
      dragListener={false} // solo se arrastra desde el botón, para poder desplazar la lista con el dedo
      dragControls={arrastre}
      onDragStart={() => (arrastrado.current = true)}
      whileDrag={{ scale: 1.03, boxShadow: "0 8px 24px rgb(0 0 0 / 60%)" }}
    >
      <div className={propios.cabeza}>
        <button
          type="button"
          className={`${propios.abrir} pulsable`}
          aria-expanded={abierto}
          aria-controls={abierto ? id : undefined}
          onClick={alAbrir}
        >
          <span className={propios.nombre}>{nombre}</span>
          <span className={propios.meta}>{escribirMeta(ejercicio)}</span>
        </button>
        {!unico && (
          <button
            type="button"
            className={propios.mover}
            aria-label={`Mover ${nombre} hacia ${primero ? "abajo" : "arriba"}`}
            onPointerDown={(evento) => {
              arrastrado.current = false;
              arrastre.start(evento);
            }}
            // Soltarlo después de arrastrar también cuenta como un toque: ese no lo mueve.
            onClick={() => !arrastrado.current && alMover(primero ? 1 : -1)}
            onKeyDown={alTeclear}
          >
            <Icono nombre="mover" />
          </button>
        )}
      </div>
      {abierto && (
        <div id={id} className={propios.detalle}>
          <CamposObjetivo objetivo={ejercicio} alCambiar={alCambiar} />
          <button type="button" className={`${propios.quitar} pulsable`} onClick={alQuitar}>
            Quitar del {dia}
          </button>
        </div>
      )}
    </Reorder.Item>
  );
}

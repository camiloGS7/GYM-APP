"use client";

import { useEffect, useEffectEvent, type CSSProperties } from "react";
import { Icono } from "@/componentes/icono";
import { escribirMedida, type RecordPersonal } from "@/lib/marcas";
import estilos from "./celebracion.module.css";

const DURA_MS = 3_000; // el destello y el confeti acaban en 1 segundo; el cartel se queda para poder leerlo

type Props = { record: RecordPersonal | null; alTerminar: () => void };

// Un récord recién hecho. No bloquea nada: los toques pasan de largo y puedes seguir.
export function Celebracion({ record, alTerminar }: Props) {
  const terminar = useEffectEvent(alTerminar);
  useEffect(() => {
    if (!record) return;
    const espera = setTimeout(() => terminar(), DURA_MS);
    return () => clearTimeout(espera);
  }, [record]);

  return (
    <div className={estilos.celebracion}>
      {record && <Fiesta key={`${record.id}-${record.marca}`} />}
      {/* Siempre está, aunque vacío: así el lector de pantalla nota cuándo aparece algo */}
      <div role="status">
        {record && (
          <div className={estilos.cartel}>
            <Icono nombre="trofeo" lado={32} />
            <div>
              <p>Récord personal</p>
              <p>
                {record.nombre}: {escribirMedida(record.marca, record.usaPeso)}. Antes,{" "}
                {escribirMedida(record.antes, record.usaPeso)}.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Los multiplicadores reparten los papeles sin que se note un patrón. Siempre caen igual, y no hace falta azar.
const PAPELES = Array.from({ length: 28 }, (_, i) => ({
  "--x": `${(i * 37 + 5) % 100}%`,
  "--deriva": `${((i * 53) % 90) - 45}px`,
  "--giro": `${((i * 97) % 540) + 180}deg`,
  "--espera": `${(i * 29) % 200}ms`,
}));

function Fiesta() {
  return (
    <div className={estilos.fiesta} aria-hidden="true">
      <div className={estilos.destello} />
      {PAPELES.map((papel, i) => (
        <span key={i} className={estilos.papel} style={papel as CSSProperties} />
      ))}
    </div>
  );
}

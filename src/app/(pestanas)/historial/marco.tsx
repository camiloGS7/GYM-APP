"use client";

import { Suspense, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams, useSelectedLayoutSegment } from "next/navigation";
import { useAlSalir } from "@/componentes/al-salir";
import { Disco } from "@/componentes/disco";
import { EstadoVacio } from "@/componentes/estado-vacio";
import { Icono } from "@/componentes/icono";
import { esFecha, mesDe, type Fecha, type Mes } from "@/lib/fechas";
import { conMayuscula, escribirDia } from "@/lib/formato";
import {
  contarMes,
  describirFalta,
  esFalta,
  primerMes,
  ultimoDia,
  verMes,
  type Dia,
  type Historial,
} from "@/lib/historial";
import { AvisoGuardado } from "../aviso-guardado";
import { useActualizarAlVolver } from "../llegada";
import { MarcoSecciones } from "../marco-secciones";
import { useMemoria } from "../memoria";
import secciones from "../secciones.module.css";
import { Calendario } from "./calendario";
import { useHistorial } from "./datos";
import estilos from "./historial.module.css";
import { rutaDelDia } from "./rutas";

// El mes que buscaste, y el día que tenías abierto al buscarlo: si abres otro, el calendario va al mes de ese.
type Busqueda = { mes: Mes; abierto: Fecha | null };

// En el teléfono se ve el calendario o el día que abriste. En escritorio, los dos; ahí "/historial" ya muestra el
// último día que entrenaste.
export function Marco({ children }: { children: ReactNode }) {
  const enCalendario = useSelectedLayoutSegment() === null;
  const Titulo = enCalendario ? "h1" : "p"; // cada pantalla tiene un solo título principal
  const [busqueda, setBusqueda] = useState<Busqueda | null>(null);
  useAlSalir(() => setBusqueda(null));
  useActualizarAlVolver();

  return (
    <MarcoSecciones
      className={estilos.marco}
      cabecera={
        <>
          <Titulo className={secciones.titulo}>Historial</Titulo>
          <Suspense>
            <CuentaDelMes busqueda={busqueda} />
          </Suspense>
        </>
      }
      menu={
        <Suspense fallback={<div className={`${estilos.cargando} cargando`} />}>
          <Menu busqueda={busqueda} alBuscar={setBusqueda} />
        </Suspense>
      }
    >
      {children}
    </MarcoSecciones>
  );
}

function useMes(busqueda: Busqueda | null) {
  const historial = useHistorial();
  const fecha = useSearchParams().get("fecha");
  const abierto = esFecha(fecha) ? fecha : null;
  const primero = primerMes(historial);
  const ultimo = mesDe(historial.hoy);
  let mes = busqueda?.abierto === abierto ? busqueda.mes : mesDe(abierto ?? historial.hoy);
  if (mes < primero || mes > ultimo) mes = ultimo;
  return { historial, abierto, primero, ultimo, mes, dias: verMes(historial, mes) };
}

function CuentaDelMes({ busqueda }: { busqueda: Busqueda | null }) {
  const { historial, dias } = useMes(busqueda);
  const { cumplidos, total } = contarMes(dias);
  if (total === 0) return null;
  return (
    <p className={estilos.cuenta}>
      <strong>
        {cumplidos} de {total}
      </strong>
      entrenamientos{historial.esEjemplo && " · Ejemplo"}
    </p>
  );
}

function Menu({ busqueda, alBuscar }: { busqueda: Busqueda | null; alBuscar: (busqueda: Busqueda) => void }) {
  const enCalendario = useSelectedLayoutSegment() === null;
  const { historial, abierto, primero, ultimo, mes, dias } = useMes(busqueda);
  useActualizarAlGuardar(historial);

  if (historial.rutinas.length === 0 && historial.entrenamientos.length === 0) {
    return (
      <EstadoVacio icono="calendario" titulo="Aún no hay entrenamientos">
        Los días que entrenes quedarán marcados en un calendario.
      </EstadoVacio>
    );
  }
  return (
    <div className={estilos.menu}>
      {enCalendario && (
        <div className="solo-telefono">
          <AvisoGuardado />
        </div>
      )}
      <Calendario
        dias={dias}
        mes={mes}
        meses={{ primero, ultimo }}
        hoy={historial.hoy}
        abierto={abierto}
        aLaVista={abierto ?? ultimoDia(historial)}
        alCambiarMes={(nuevo) => alBuscar({ mes: nuevo, abierto })}
      />
      <Faltas dias={dias.filter(esFalta)} motivos={historial.motivos} />
    </div>
  );
}

// Cuando termina de guardarse lo que hiciste, este calendario ya es viejo.
function useActualizarAlGuardar({ leidoEn }: Historial) {
  const { cola } = useMemoria();
  const router = useRouter();
  const esViejo = cola.envios.length === 0 && leidoEn < cola.guardadoEn;
  useEffect(() => {
    if (esViejo) router.refresh();
  }, [esViejo, router]);
}

function Faltas({ dias, motivos }: { dias: Dia[]; motivos: Historial["motivos"] }) {
  if (dias.length === 0) return null;
  return (
    <section className={`${estilos.faltas} solo-telefono`}>
      <h2>Días que faltaste</h2>
      <ul className={secciones.lista}>
        {dias.map((dia) => (
          <li key={dia.fecha}>
            <Link href={rutaDelDia(dia.fecha)} className={`${secciones.fila} ${estilos.falta} pulsable`}>
              <Disco estado={dia.estado} />
              <span className={secciones.textos}>
                <strong>
                  {conMayuscula(escribirDia(dia.fecha))}, {dia.nombre}
                </strong>
                <span className="apoyo">
                  {describirFalta(dia, motivos.find(({ fecha }) => fecha === dia.fecha)?.motivo)}
                </span>
              </span>
              <Icono nombre="derecha" lado={20} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

import type { ReactNode } from "react";
import Link from "next/link";
import { EstadoVacio } from "@/componentes/estado-vacio";
import { Icono } from "@/componentes/icono";
import { contarSeries, type EjercicioPlaneado, type Entrenamiento } from "@/lib/entrenamiento";
import { diaDeLaSemana } from "@/lib/fechas";
import { escribirMeta, escribirNumero, nombreDelDia, partesDelDia, plural, resumirPlan, unirConO } from "@/lib/formato";
import type { DiaPlaneado, Hoy } from "@/lib/hoy";
import { RUTAS } from "@/lib/rutina";
import { CabeceraDia, Columnas } from "./marco-dia";
import estilos from "./pantalla-hoy.module.css";

type Props = {
  hoy: Hoy;
  aviso: ReactNode;
  alEmpezar: () => void;
  alRetomar: () => void; // uno que ya habías terminado
};

// Solo dibuja lo que recibe: no sabe de dónde salen los datos.
export function PantallaHoy({ hoy, aviso, alEmpezar, alRetomar }: Props) {
  const { plan, falta, sinEjercicios, entrenamiento } = hoy;

  return (
    <main className="pantalla">
      <CabeceraDia
        hoy={hoy}
        titulo={entrenamiento?.nombre ?? plan?.nombre ?? sinEjercicios ?? "Descanso"}
        detalle={describir(hoy)}
        detalleEnEscritorio={!plan}
      />
      {aviso}
      <Columnas racha={hoy.racha}>
        <div className={estilos.bloques}>
          {entrenamiento?.terminadoEn ? (
            <Terminado entrenamiento={entrenamiento} manana={hoy.manana} alRetomar={alRetomar} />
          ) : plan ? (
            <Plan hoy={hoy} plan={plan} alEmpezar={alEmpezar} />
          ) : falta ? (
            <Falta hoy={hoy} falta={falta} alEmpezar={alEmpezar} />
          ) : sinEjercicios ? (
            <SinEjercicios nombre={sinEjercicios} diaSemana={diaDeLaSemana(hoy.fecha)} />
          ) : (
            <Descanso manana={hoy.manana} />
          )}
        </div>
      </Columnas>
    </main>
  );
}

function describir({ plan, falta, sinEjercicios, manana, entrenamiento }: Hoy) {
  if (entrenamiento?.terminadoEn) return "Entrenamiento terminado";
  if (entrenamiento) {
    const { hechas, total } = contarSeries(entrenamiento);
    return `${hechas} de ${plural(total, "serie")} hechas`;
  }
  if (plan) return resumirPlan(plan.ejercicios);
  if (sinEjercicios) return "Sin ejercicios todavía";
  if (falta) return manana ? `Mañana toca ${manana.nombre}` : "Mañana también descansas";
  return "Hoy no toca nada";
}

type PropsPlan = Pick<Props, "hoy" | "alEmpezar"> & { plan: DiaPlaneado };

function Plan({ hoy, plan, alEmpezar }: PropsPlan) {
  return (
    <Bloque
      boton={
        <Link href="/entrenamiento" className="boton pulsable" onClick={alEmpezar}>
          {hoy.entrenamiento ? "Continuar entrenamiento" : "Empezar entrenamiento"}
        </Link>
      }
    >
      <div className="solo-escritorio">
        <h2>Entrenamiento de hoy</h2>
        <p className="apoyo">{describir(hoy)}</p>
      </div>
      <ol className={estilos.ejercicios} aria-label="Ejercicios de hoy">
        {plan.ejercicios.map((ejercicio) => (
          <li key={ejercicio.id} className={estilos.ejercicio}>
            <div className={estilos.textos}>
              <p className={estilos.nombre}>{ejercicio.nombre}</p>
              <p className={estilos.meta}>{escribirMeta(ejercicio)}</p>
            </div>
            <div className={estilos.marca}>
              <p>{escribirPeso(ejercicio)}</p>
              <p className="apoyo solo-escritorio">
                {ejercicio.anteriores.map(({ repeticiones }) => repeticiones).join(", ")}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </Bloque>
  );
}

// El peso con el que empezaste la última vez
function escribirPeso({ anteriores }: EjercicioPlaneado) {
  if (anteriores.length === 0) return "primera vez";
  const { pesoKg } = anteriores[0];
  return pesoKg === null ? "sin peso" : `${escribirNumero(pesoKg)} kg`;
}

type PropsFalta = Pick<Props, "hoy" | "alEmpezar"> & { falta: NonNullable<Hoy["falta"]> };

function Falta({ hoy, falta, alEmpezar }: PropsFalta) {
  const { nombre } = partesDelDia(falta.fecha);
  const descansos = hoy.semana
    .filter(({ fecha, estado }) => fecha > hoy.fecha && estado === "descanso")
    .map(({ fecha }) => `el ${partesDelDia(fecha).nombre}`);

  return (
    <Bloque
      boton={
        <Link href="/entrenamiento" className="boton pulsable" onClick={alEmpezar}>
          {hoy.entrenamiento ? "Continuar entrenamiento" : `Recuperar ${falta.nombre}`}
        </Link>
      }
    >
      <div>
        <h2>
          {hoy.entrenamiento ? "Recuperas" : "Te falta"} {falta.nombre} del {nombre}
        </h2>
        <p className="apoyo">
          {hoy.entrenamiento
            ? `El ${nombre} ya cuenta para tu racha.`
            : `Puedes recuperarlo ${unirConO(["hoy", ...descansos])}. Así tu racha sigue.`}
        </p>
      </div>
      <ListaCorta ejercicios={falta.ejercicios} />
    </Bloque>
  );
}

function SinEjercicios({ nombre, diaSemana }: { nombre: string; diaSemana: number }) {
  return (
    <EstadoVacio
      icono="pesa"
      titulo={`${nombre} aún no tiene ejercicios`}
      accion={
        <Link href={`/ajustes/rutina/${RUTAS[diaSemana - 1]}`} className="boton pulsable">
          Añadir ejercicios
        </Link>
      }
    >
      Añade el primero con sus series y repeticiones. Lo verás aquí cada {nombreDelDia(diaSemana)}.
    </EstadoVacio>
  );
}

function Descanso({ manana }: { manana: DiaPlaneado | null }) {
  return (
    <Bloque>
      <div>
        <h2>{manana ? `Mañana, ${manana.nombre}` : "Mañana también descansas"}</h2>
        {manana && <p className="apoyo">{resumirPlan(manana.ejercicios)}</p>}
      </div>
      {manana && manana.ejercicios.length > 0 && <ListaCorta ejercicios={manana.ejercicios} />}
    </Bloque>
  );
}

type PropsTerminado = Pick<Props, "alRetomar"> & Pick<Hoy, "manana"> & { entrenamiento: Entrenamiento };

function Terminado({ entrenamiento, manana, alRetomar }: PropsTerminado) {
  const { nombre, recupera } = entrenamiento;
  const { hechas, total } = contarSeries(entrenamiento);

  return (
    <>
      <Bloque>
        <div className={estilos.hecho}>
          <span className={estilos.chulo}>
            <Icono nombre="chulo" lado={28} grosor={3} />
          </span>
          <div>
            <h2>Hecho</h2>
            <p className="apoyo">
              {hechas < total ? `${hechas} de ${plural(total, "serie")}` : plural(total, "serie")}
              {recupera && `. Recuperaste ${nombre} del ${partesDelDia(recupera).nombre}`}
            </p>
          </div>
        </div>
        <Link href="/entrenamiento" className="boton secundario pulsable" onClick={alRetomar}>
          Volver al entrenamiento
        </Link>
      </Bloque>
      <Bloque>
        <div className={estilos.manana}>
          <div>
            <p className="apoyo">Mañana</p>
            <h2 className={estilos.nombre}>{manana?.nombre ?? "Descanso"}</h2>
          </div>
          <p className="apoyo">{manana ? resumirPlan(manana.ejercicios) : "Sin entrenamiento"}</p>
        </div>
      </Bloque>
    </>
  );
}

function ListaCorta({ ejercicios }: { ejercicios: EjercicioPlaneado[] }) {
  return (
    <ul className={estilos.listaCorta}>
      {ejercicios.map((ejercicio) => (
        <li key={ejercicio.id}>
          <span>{ejercicio.nombre}</span>
          <span>{escribirMeta(ejercicio)}</span>
        </li>
      ))}
    </ul>
  );
}

// En el teléfono el botón queda fijo sobre las pestañas; en escritorio va dentro de la tarjeta.
function Bloque({ children, boton }: { children: ReactNode; boton?: ReactNode }) {
  return (
    <section className={estilos.bloque} data-con-boton={boton ? true : undefined}>
      <div className={`${estilos.contenido} tarjeta`}>{children}</div>
      {boton && <div className={estilos.pie}>{boton}</div>}
    </section>
  );
}

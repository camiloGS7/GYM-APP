"use client";

import { createContext, use, useReducer, type ReactNode } from "react";
import { empezar, reducir, type Accion, type Entrenamiento } from "@/lib/entrenamiento";
import { esElMismoDia, type Hoy } from "@/lib/hoy";

// Lo que el navegador recuerda mientras la app está abierta. Al recargar la página se pierde.

type EnCurso = {
  hoy: Hoy; // el día tal como estaba al empezar
  entrenamiento: Entrenamiento;
  terminado: boolean;
};

type Memoria = {
  hoy: Hoy | null; // lo último que llegó de la base
  enCurso: EnCurso | null; // lo que haces ahora; todavía no se guarda en la base
};

type AccionMemoria =
  | { tipo: "llego"; hoy: Hoy }
  | { tipo: "empezar"; hoy: Hoy }
  | { tipo: "terminar" }
  | Accion;

function reducirMemoria(memoria: Memoria, accion: AccionMemoria): Memoria {
  const { enCurso } = memoria;

  if (accion.tipo === "llego") return { ...memoria, hoy: accion.hoy };

  if (accion.tipo === "empezar") {
    const { hoy } = accion;
    const toca = hoy.plan ?? hoy.falta;
    // Si ya lo empezaste hoy, el mismo botón lo continúa.
    if (!toca || (enCurso && esElMismoDia(enCurso.hoy, hoy))) return memoria;
    const recupera = hoy.plan ? null : hoy.falta?.fecha;
    const entrenamiento = empezar(toca.nombre, toca.ejercicios, recupera);
    return { ...memoria, enCurso: { hoy, entrenamiento, terminado: false } };
  }

  if (!enCurso) return memoria;
  if (accion.tipo === "terminar") return { ...memoria, enCurso: { ...enCurso, terminado: true } };
  const entrenamiento = reducir(enCurso.entrenamiento, accion);
  return { ...memoria, enCurso: { ...enCurso, entrenamiento } };
}

const Contexto = createContext<[Memoria, (accion: AccionMemoria) => void] | null>(null);

export function ProveedorMemoria({ children }: { children: ReactNode }) {
  const valor = useReducer(reducirMemoria, { hoy: null, enCurso: null });
  return <Contexto value={valor}>{children}</Contexto>;
}

export function useMemoria() {
  const valor = use(Contexto);
  if (!valor) throw new Error("useMemoria necesita estar dentro de ProveedorMemoria");
  const [memoria, despachar] = valor;
  return { ...memoria, despachar };
}

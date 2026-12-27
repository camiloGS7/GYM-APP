"use client";

import { createContext, use, useEffect, useReducer, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { contarSeries, empezar, reducir, type Accion, type Entrenamiento } from "@/lib/entrenamiento";
import { esElMismoDia, type Hoy } from "@/lib/hoy";
import type { Borrador } from "@/lib/rutina";

// Lo que el navegador recuerda mientras la app está abierta. Al recargar la página se pierde.

type EnCurso = {
  hoy: Hoy; // el día tal como estaba al empezar
  entrenamiento: Entrenamiento;
  terminado: boolean;
};

type Memoria = {
  hoy: Hoy | null; // lo último que llegó de la base
  enCurso: EnCurso | null; // lo que haces ahora; todavía no se guarda en la base
  borradores: Borrador[]; // los días de la rutina que cambiaste y no has guardado
  aviso: Aviso | null; // lo que acabas de guardar, y en qué pantalla decírtelo
};

type Aviso = { ruta: string; texto: string };

type AccionMemoria =
  | { tipo: "llego"; hoy: Hoy }
  | { tipo: "empezar"; hoy: Hoy }
  | { tipo: "terminar" }
  | { tipo: "editar"; borrador: Borrador }
  | { tipo: "descartar"; diaSemana: number }
  | { tipo: "guardado"; aviso: Aviso; borrador?: Borrador }
  | { tipo: "visto" }
  | Accion;

function reducirMemoria(memoria: Memoria, accion: AccionMemoria): Memoria {
  const { enCurso, borradores } = memoria;

  switch (accion.tipo) {
    case "llego":
      return { ...memoria, hoy: accion.hoy };

    case "empezar": {
      const { hoy } = accion;
      const toca = hoy.plan ?? hoy.falta;
      if (!toca) return memoria;
      // Si ya confirmaste algo hoy, el mismo botón lo continúa.
      const yaVas = enCurso && esElMismoDia(enCurso.hoy, hoy) && contarSeries(enCurso.entrenamiento).hechas > 0;
      if (yaVas) return memoria;
      const recupera = hoy.plan ? null : hoy.falta?.fecha;
      const entrenamiento = empezar(toca.nombre, toca.ejercicios, recupera);
      return { ...memoria, enCurso: { hoy, entrenamiento, terminado: false } };
    }

    case "editar": {
      const { borrador } = accion;
      return { ...memoria, borradores: [...sinDia(borradores, borrador.ahora.diaSemana), borrador] };
    }

    case "descartar":
      return { ...memoria, borradores: sinDia(borradores, accion.diaSemana) };

    case "guardado":
      return {
        ...memoria,
        hoy: null, // lo que se recordaba pudo cambiar: que no se vea mientras llega lo nuevo
        aviso: accion.aviso,
        // Solo se quita el que se guardó: si alcanzaste a cambiarle algo más, es otro y se queda.
        borradores: borradores.filter((borrador) => borrador !== accion.borrador),
      };

    case "visto":
      return { ...memoria, aviso: null };
  }

  if (!enCurso) return memoria;
  if (accion.tipo === "terminar") return { ...memoria, enCurso: { ...enCurso, terminado: true } };
  const entrenamiento = reducir(enCurso.entrenamiento, accion);
  return { ...memoria, enCurso: { ...enCurso, entrenamiento } };
}

function sinDia(borradores: Borrador[], diaSemana: number) {
  return borradores.filter(({ ahora }) => ahora.diaSemana !== diaSemana);
}

const VACIA: Memoria = { hoy: null, enCurso: null, borradores: [], aviso: null };

const Contexto = createContext<[Memoria, (accion: AccionMemoria) => void] | null>(null);

export function ProveedorMemoria({ children }: { children: ReactNode }) {
  const [memoria, despachar] = useReducer(reducirMemoria, VACIA);
  const ruta = usePathname();
  const seEstaViendo = memoria.aviso?.ruta === ruta;

  // Al salir de la pantalla que muestra el aviso, ya lo leíste.
  useEffect(() => {
    if (seEstaViendo) return () => despachar({ tipo: "visto" });
  }, [seEstaViendo]);

  return <Contexto value={[memoria, despachar]}>{children}</Contexto>;
}

export function useMemoria() {
  const valor = use(Contexto);
  if (!valor) throw new Error("useMemoria necesita estar dentro de ProveedorMemoria");
  const [memoria, despachar] = valor;
  return { ...memoria, despachar };
}

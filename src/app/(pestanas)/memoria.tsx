"use client";

import { createContext, use, useEffect, useReducer, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { COLA_VACIA, crearEnvio, encolar, reducirCola, type AccionCola, type Cola } from "@/lib/cola";
import { cambioDe, contarSeries, empezar, reducir, type Accion } from "@/lib/entrenamiento";
import { esElMismoDia, type Hoy } from "@/lib/hoy";
import type { Borrador } from "@/lib/rutina";
import { sincronizar, type EnCurso } from "@/lib/sincronizar";
import { useEnvios } from "./envios";

// Lo que el navegador recuerda mientras la app está abierta. Al recargar la página se pierde, y lo que
// ya se guardó vuelve a llegar de la base.
type Memoria = {
  cuenta: string | null; // de quién es todo esto
  hoy: Hoy | null; // lo último que llegó de la base
  enCurso: EnCurso | null;
  cola: Cola; // lo que confirmaste y todavía no llega a la base
  borradores: Borrador[]; // los días de la rutina que cambiaste y no has guardado
  aviso: Aviso | null; // lo que acabas de guardar, y en qué pantalla decírtelo
};

type Aviso = { ruta: string; texto: string };

type AccionMemoria =
  | { tipo: "llego"; hoy: Hoy }
  | { tipo: "empezar"; hoy: Hoy; ahora: string }
  | { tipo: "editar"; borrador: Borrador }
  | { tipo: "descartar"; diaSemana: number }
  | { tipo: "guardado"; aviso: Aviso; borrador?: Borrador }
  | { tipo: "visto" }
  | AccionCola
  | Accion;

function reducirMemoria(memoria: Memoria, accion: AccionMemoria): Memoria {
  const { enCurso, cola, borradores } = memoria;

  switch (accion.tipo) {
    case "llego": {
      const { hoy } = accion;
      // En otra ventana entró otra cuenta: nada de lo que hay aquí es suyo.
      if (memoria.cuenta !== null && memoria.cuenta !== hoy.usuario.id) return reducirMemoria(VACIA, accion);
      // Al volver a una pantalla que seguía montada, repite lo que mostraba. Puede ser más viejo.
      if (memoria.hoy && hoy.leidoEn < memoria.hoy.leidoEn) return memoria;
      return {
        ...memoria,
        cuenta: hoy.usuario.id,
        hoy,
        enCurso: sincronizar(enCurso, cola, hoy),
        cola: reducirCola(cola, { tipo: "reintentar" }), // si llegaron datos, puede que ya haya señal
      };
    }

    case "empezar": {
      const { hoy, ahora } = accion;
      const toca = hoy.plan ?? hoy.falta;
      // Si ya confirmaste algo hoy, el mismo botón lo continúa.
      const yaVas = enCurso && esElMismoDia(enCurso.hoy, hoy) && contarSeries(enCurso.entrenamiento).hechas > 0;
      if (!toca || yaVas) return memoria;
      const recupera = hoy.plan ? null : (hoy.falta?.fecha ?? null);
      return { ...memoria, enCurso: { hoy, entrenamiento: empezar(toca.nombre, toca.ejercicios, recupera, ahora) } };
    }

    case "recibido":
    case "fallo":
    case "tarda":
    case "reintentar":
      return { ...memoria, cola: reducirCola(cola, accion) };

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

  // Lo que haces en el entrenamiento se ve al instante. Si cambia algo en la base, además entra a la cola.
  if (!enCurso) return memoria;
  const cambio = cambioDe(enCurso.entrenamiento, accion);
  const entrenamiento = reducir(enCurso.entrenamiento, accion);
  return {
    ...memoria,
    enCurso: { ...enCurso, entrenamiento },
    cola: cambio ? encolar(cola, crearEnvio(enCurso.hoy, entrenamiento, cambio)) : cola,
  };
}

function sinDia(borradores: Borrador[], diaSemana: number) {
  return borradores.filter(({ ahora }) => ahora.diaSemana !== diaSemana);
}

const VACIA: Memoria = { cuenta: null, hoy: null, enCurso: null, cola: COLA_VACIA, borradores: [], aviso: null };

const Contexto = createContext<[Memoria, (accion: AccionMemoria) => void] | null>(null);

export function ProveedorMemoria({ children }: { children: ReactNode }) {
  const [memoria, despachar] = useReducer(reducirMemoria, VACIA);
  const ruta = usePathname();
  const seEstaViendo = memoria.aviso?.ruta === ruta;
  useEnvios(memoria.cola, despachar);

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

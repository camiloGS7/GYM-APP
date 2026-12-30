"use client";

import { createContext, use, useEffect, useReducer, useState, useSyncExternalStore, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useOffline } from "next/offline";
import type { Copiada, Copias, Leido } from "@/lib/copias";
import { reducirMemoria, VACIA, type AccionMemoria, type Memoria } from "@/lib/memoria";
import {
  copiarCuaderno,
  copiarEnCurso,
  copiarEnvios,
  copiarLectura,
  recordar,
  recordarCuenta,
  ultimaCuenta,
} from "@/lib/recuerdo";
import { useEnvios } from "./envios";
import { crearLector, type Lector } from "./lector";

type Valor = { memoria: Memoria; despachar: (accion: AccionMemoria) => void; lector: Lector };

const Contexto = createContext<Valor | null>(null);

// Empieza con lo de la última cuenta que entró aquí. El servidor confirma después de quién es la sesión, pero con
// poca señal eso puede tardar.
function empezarMemoria(sinRed: boolean): Memoria {
  const vacia: Memoria = sinRed ? { ...VACIA, respuesta: "sinRed" } : VACIA;
  const cuenta = typeof window === "undefined" ? null : ultimaCuenta();
  if (!cuenta) return vacia;
  const suya = reducirMemoria(vacia, { tipo: "entro", cuenta, recuerdo: recordar(cuenta), ahora: Date.now() });
  return { ...suya, recordada: cuenta };
}

type PropsProveedor = { sinRed?: boolean; children: ReactNode };

export function ProveedorMemoria({ sinRed = false, children }: PropsProveedor) {
  const router = useRouter();
  const [memoria, despachar] = useReducer(reducirMemoria, sinRed, empezarMemoria);
  // Si la sesión se cerró, al pedir la página entera Next.js te lleva a Entrar. Sin señal no la pide: no te saca de tu
  // entrenamiento, y lo que anotes ya avisa por su cuenta.
  const [lector] = useState(() => crearLector(memoria, despachar, () => !sinRed && router.refresh()));
  const { cuenta, cuaderno, enCurso, cola, copias, guardados } = memoria;
  useEnvios(cola, despachar);

  // Por separado: si tienes la app en dos pestañas, la que no tiene nada pendiente no borra lo de la otra.
  useEffect(() => {
    if (cuenta) copiarEnvios(cuenta, cola.envios);
  }, [cuenta, cola.envios]);
  useEffect(() => {
    if (cuenta) copiarEnCurso(cuenta, enCurso);
  }, [cuenta, enCurso]);
  useEffect(() => {
    if (cuenta && cuaderno !== undefined) copiarCuaderno(cuenta, cuaderno);
  }, [cuenta, cuaderno]);
  useEffect(() => {
    if (cuenta) recordarCuenta(cuenta);
  }, [cuenta]);
  useCopiar(cuenta, "historial", copias.historial);
  useCopiar(cuenta, "progreso", copias.progreso);
  useCopiar(cuenta, "ajustes", copias.ajustes);

  // Lo que acabas de guardar cambia el cuaderno. Pide el nuevo sin esperar a que abras Hoy: si te vas y mañana no
  // hay señal, la copia ya tiene ese cambio. Si ya venía uno en camino, puede no traerlo.
  useEffect(() => {
    if (guardados > 0) lector.actualizar("hoy", performance.now());
  }, [guardados, lector]);

  // El teléfono puede tener la app abierta durante días. Al volver a ella pasa al de hoy, haya señal o no.
  useEffect(() => {
    function alVolver() {
      if (!document.hidden) despachar({ tipo: "volvio", ahora: Date.now() });
    }
    document.addEventListener("visibilitychange", alVolver);
    return () => document.removeEventListener("visibilitychange", alVolver);
  }, []);

  return <Contexto value={{ memoria, despachar, lector }}>{children}</Contexto>;
}

function useCopiar<L extends Copiada>(cuenta: string | null, lectura: L, datos: Copias[L]) {
  useEffect(() => {
    if (cuenta && datos) copiarLectura(cuenta, { lectura, datos } as Leido<Copiada>);
  }, [cuenta, lectura, datos]);
}

function useValor() {
  const valor = use(Contexto);
  if (!valor) throw new Error("Hace falta estar dentro de ProveedorMemoria");
  return valor;
}

const nuncaCambia = () => () => {};

// El servidor dibuja cada parte de la página sin saber qué hay en este navegador. Para que React la reconozca al
// tomar el control, empieza igual que allá, con la memoria vacía, y enseguida pasa a la de verdad.
export function useMemoria() {
  const { memoria, despachar } = useValor();
  const enNavegador = useSyncExternalStore(nuncaCambia, () => true, () => false);
  return { ...(enNavegador ? memoria : VACIA), despachar };
}

export function useLector() {
  return useValor().lector;
}

// La señal se perdió con la app abierta, o la abriste sin ella.
export function useSinConexion() {
  const { respuesta } = useMemoria();
  return useOffline() || respuesta === "sinRed";
}

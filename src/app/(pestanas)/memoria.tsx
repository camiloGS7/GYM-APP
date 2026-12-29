"use client";

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useReducer,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { aplicarAgua, type CambioAgua } from "@/lib/agua";
import {
  COLA_VACIA,
  crearEnvio,
  encolar,
  reducirCola,
  retomarCola,
  type AccionCola,
  type Cola,
} from "@/lib/cola";
import { anotar, armarHoy, pasarPagina, recibir, type Cuaderno } from "@/lib/cuaderno";
import { aplicar, cambioDe, reducir, type Accion, type Cambio } from "@/lib/entrenamiento";
import { diaEnBogota } from "@/lib/fechas";
import { ponerAlDia, type DiaLeido } from "@/lib/historial";
import type { Hoy } from "@/lib/hoy";
import {
  copiarCuaderno,
  copiarEnCurso,
  copiarEnvios,
  recordar,
  recordarCuenta,
  ultimaCuenta,
  type Recuerdo,
} from "@/lib/recuerdo";
import type { Borrador } from "@/lib/rutina";
import { abrir, retomar, sincronizar, type EnCurso } from "@/lib/sincronizar";
import { pedirCuaderno, useEnvios } from "./envios";

// Lo que la app recuerda mientras está abierta. Del cuaderno, del entrenamiento y de la cola queda además una copia
// en el navegador, porque al recargar la página esto se pierde.
type Memoria = {
  cuenta: string | null; // de quién es todo esto; null: todavía no se sabe
  // De la base, cuando se le preguntó qué hay. "sinRed": la app se abrió sin señal y no hay a quién preguntarle.
  respuesta: "espera" | "llego" | "fallo" | "sinRed";
  // Lo último que se sabe de tus días: lo que llegó de ella o, mientras responde, la copia que quedó aquí. Null si
  // no hay ninguno de los dos o si aún no tienes rutina.
  cuaderno: Cuaderno | null;
  enCurso: EnCurso | null;
  cola: Cola; // lo que confirmaste y todavía no llega a la base
  borradores: Borrador[]; // los días de la rutina que cambiaste y no has guardado
  guardados: number; // cuántas veces guardaste algo en Ajustes o en el Historial
  aviso: Aviso | null; // lo que acabas de guardar, y en qué pantalla decírtelo
};

type Aviso = { ruta: string; texto: string }; // la ruta va completa: "/historial/dia?fecha=2027-01-07"

type AccionMemoria =
  | { tipo: "entro"; cuenta: string; recuerdo: Recuerdo; ahora: number }
  | { tipo: "llego"; cuaderno: Cuaderno | null }
  | { tipo: "noLlego" }
  | { tipo: "volvio"; ahora: number } // a la app, que seguía abierta: puede ser otro día
  | { tipo: "agua"; cambio: CambioAgua }
  | { tipo: "empezar"; hoy: Hoy; ahora: string }
  | { tipo: "editar"; borrador: Borrador }
  | { tipo: "descartar"; diaSemana: number }
  | { tipo: "cambioDeSerie"; cambio: Cambio } // del que tienes abierto, pero hecho en el Historial
  | { tipo: "llegoDia"; dia: DiaLeido }
  | { tipo: "guardado"; aviso?: Aviso; borrador?: Borrador }
  | { tipo: "visto" }
  | AccionCola
  | Accion;

function reducirMemoria(antes: Memoria, accion: AccionMemoria): Memoria {
  const memoria = pasar(antes, accion);
  const { enCurso, cuaderno } = memoria;
  if (!enCurso || !cuaderno || (enCurso === antes.enCurso && cuaderno === antes.cuaderno)) return memoria;
  // Lo que llevas del entrenamiento va también al cuaderno, que es lo que verás mañana si no hay señal.
  return { ...memoria, cuaderno: anotar(cuaderno, enCurso.hoy.fecha, enCurso.entrenamiento) };
}

function pasar(memoria: Memoria, accion: AccionMemoria): Memoria {
  const { cuaderno, enCurso, cola, borradores } = memoria;

  switch (accion.tipo) {
    case "entro": {
      const { cuenta, recuerdo, ahora } = accion;
      if (memoria.cuenta === cuenta) return memoria;
      // Empieza con lo suyo. Si en otra ventana entró otra cuenta, nada de lo que había aquí es de ella.
      const suya = {
        ...(memoria.cuenta === null ? memoria : VACIA),
        cuenta,
        enCurso: retomar(recuerdo, ahora),
        cola: retomarCola(recuerdo.envios),
      };
      if (!recuerdo.cuaderno) return suya;
      const deHoy = pasarPagina(recuerdo.cuaderno, diaEnBogota(new Date(ahora)));
      return { ...suya, cuaderno: deHoy, enCurso: sincronizar(suya.enCurso, suya.cola, armarHoy(deHoy), ahora) };
    }

    case "llego": {
      const nuevo = accion.cuaderno && recibir(cuaderno, accion.cuaderno, cola);
      if (!nuevo || nuevo === cuaderno) return { ...memoria, respuesta: "llego" };
      return {
        ...memoria,
        respuesta: "llego",
        cuaderno: nuevo,
        enCurso: sincronizar(enCurso, cola, armarHoy(nuevo)),
        cola: reducirCola(cola, { tipo: "reintentar" }), // si llegaron datos, puede que ya haya señal
      };
    }

    case "noLlego":
      return { ...memoria, respuesta: "fallo" };

    case "volvio": {
      const { ahora } = accion;
      const deHoy = cuaderno && pasarPagina(cuaderno, diaEnBogota(new Date(ahora)));
      if (!deHoy || deHoy === cuaderno) return memoria;
      return { ...memoria, cuaderno: deHoy, enCurso: sincronizar(enCurso, cola, armarHoy(deHoy), ahora) };
    }

    case "agua": {
      if (!cuaderno) return memoria;
      const { cambio } = accion;
      // Con la app abierta desde ayer, un vaso ya cuenta para el día nuevo.
      const fecha = cambio.tipo === "tomar" ? diaEnBogota(new Date(cambio.toma.tomadaEn)) : cuaderno.hoy;
      const deHoy = pasarPagina(cuaderno, fecha);
      const tomas = aplicarAgua(deHoy.agua.tomas, cambio);
      return {
        ...memoria,
        cuaderno: { ...deHoy, agua: { ...deHoy.agua, tomas } },
        cola: encolar(cola, { usuarioId: deHoy.usuario.id, fecha: deHoy.hoy, agua: cambio }),
      };
    }

    case "empezar":
      return { ...memoria, enCurso: abrir(enCurso, cola, accion.hoy, accion.ahora) };

    case "recibido":
    case "rechazado":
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
        cuaderno: null, // lo que se recordaba pudo cambiar: que no se vea mientras llega lo nuevo
        guardados: memoria.guardados + 1,
        aviso: accion.aviso ?? null,
        // Solo se quita el que se guardó: si alcanzaste a cambiarle algo más, es otro y se queda.
        borradores: borradores.filter((borrador) => borrador !== accion.borrador),
      };

    case "visto":
      return { ...memoria, aviso: null };

    case "llegoDia":
      return { ...memoria, enCurso: ponerAlDia(enCurso, cola, accion.dia) };

    case "cambioDeSerie": {
      if (!enCurso) return memoria;
      const { cambio } = accion;
      const entrenamiento = { ...aplicar(enCurso.entrenamiento, cambio), corrigiendo: null };
      const envio = crearEnvio(enCurso.hoy, entrenamiento, cambio);
      return { ...memoria, enCurso: { ...enCurso, entrenamiento }, cola: encolar(cola, envio) };
    }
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

const VACIA: Memoria = {
  cuenta: null,
  respuesta: "espera",
  cuaderno: null,
  enCurso: null,
  cola: COLA_VACIA,
  borradores: [],
  guardados: 0,
  aviso: null,
};

// Entra una cuenta, con lo que dejó copiado en este navegador.
function entrar(cuenta: string): AccionMemoria {
  return { tipo: "entro", cuenta, recuerdo: recordar(cuenta), ahora: Date.now() };
}

// Empieza con lo de la última cuenta que entró aquí. El servidor confirma después de quién es la sesión, pero con
// poca señal eso puede tardar.
function empezarMemoria(sinRed: boolean): Memoria {
  const vacia: Memoria = sinRed ? { ...VACIA, respuesta: "sinRed" } : VACIA;
  const cuenta = typeof window === "undefined" ? null : ultimaCuenta();
  return cuenta ? reducirMemoria(vacia, entrar(cuenta)) : vacia;
}

const Contexto = createContext<[Memoria, (accion: AccionMemoria) => void] | null>(null);

type PropsProveedor = { sinRed?: boolean; children: ReactNode };

export function ProveedorMemoria({ sinRed = false, children }: PropsProveedor) {
  const [memoria, despachar] = useReducer(reducirMemoria, sinRed, empezarMemoria);
  const { cuenta, cuaderno, enCurso, cola, guardados } = memoria;
  useEnvios(cola, despachar);

  // Por separado: si tienes la app en dos pestañas, la que no tiene nada pendiente no borra lo de la otra.
  useEffect(() => {
    if (cuenta) copiarEnvios(cuenta, cola.envios);
  }, [cuenta, cola.envios]);
  useEffect(() => {
    if (cuenta) copiarEnCurso(cuenta, enCurso);
  }, [cuenta, enCurso]);
  useEffect(() => {
    if (cuenta && cuaderno) copiarCuaderno(cuenta, cuaderno);
  }, [cuenta, cuaderno]);
  useEffect(() => {
    if (cuenta) recordarCuenta(cuenta);
  }, [cuenta]);

  // Lo que acabas de guardar cambia el cuaderno. Pide el nuevo sin esperar a que abras Hoy: si te vas y mañana no
  // hay señal, la copia ya tiene ese cambio.
  useEffect(() => {
    if (guardados === 0) return;
    pedirCuaderno().then((nuevo) => {
      if (!nuevo) return;
      despachar(entrar(nuevo.usuario.id)); // si abriste la app en Ajustes, todavía no se sabía
      despachar({ tipo: "llego", cuaderno: nuevo });
    });
  }, [guardados]);

  // El teléfono puede tener la app abierta durante días. Al volver a ella pasa al de hoy, haya señal o no.
  useEffect(() => {
    function alVolver() {
      if (!document.hidden) despachar({ tipo: "volvio", ahora: Date.now() });
    }
    document.addEventListener("visibilitychange", alVolver);
    return () => document.removeEventListener("visibilitychange", alVolver);
  }, []);

  return <Contexto value={[memoria, despachar]}>{children}</Contexto>;
}

const nuncaCambia = () => () => {};

// El servidor dibuja cada parte de la página sin saber qué hay en este navegador. Para que React la reconozca al
// tomar el control, empieza igual que allá, con la memoria vacía, y enseguida pasa a la de verdad.
export function useMemoria() {
  const valor = use(Contexto);
  if (!valor) throw new Error("useMemoria necesita estar dentro de ProveedorMemoria");
  const enNavegador = useSyncExternalStore(nuncaCambia, () => true, () => false);
  const [memoria, despachar] = valor;
  return { ...(enNavegador ? memoria : VACIA), despachar };
}

// Dice de quién es la sesión. Si es la que ya estaba, no cambia nada.
export function useEntrar() {
  const { despachar } = useMemoria();
  return useCallback((cuenta: string) => despachar(entrar(cuenta)), [despachar]);
}

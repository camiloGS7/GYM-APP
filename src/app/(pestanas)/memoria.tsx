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
import {
  COLA_VACIA,
  crearEnvio,
  encolar,
  reducirCola,
  retomarCola,
  type AccionCola,
  type Cola,
} from "@/lib/cola";
import { aplicar, cambioDe, reducir, type Accion, type Cambio } from "@/lib/entrenamiento";
import { ponerAlDia, type DiaLeido } from "@/lib/historial";
import type { Hoy } from "@/lib/hoy";
import { copiarEnCurso, copiarEnvios, recordar, type Recuerdo } from "@/lib/recuerdo";
import type { Borrador } from "@/lib/rutina";
import { abrir, retomar, sincronizar, type EnCurso } from "@/lib/sincronizar";
import { useEnvios } from "./envios";

// Lo que la app recuerda mientras está abierta. Del entrenamiento y de la cola queda además una copia en el
// navegador, porque al recargar la página esto se pierde.
type Memoria = {
  cuenta: string | null; // de quién es todo esto; null: todavía no se sabe
  respuesta: "espera" | "llego" | "fallo"; // de la base, cuando se le preguntó qué hay
  hoy: Hoy | null; // lo último que llegó de ella. Null si aún no tienes rutina
  enCurso: EnCurso | null;
  cola: Cola; // lo que confirmaste y todavía no llega a la base
  borradores: Borrador[]; // los días de la rutina que cambiaste y no has guardado
  aviso: Aviso | null; // lo que acabas de guardar, y en qué pantalla decírtelo
};

type Aviso = { ruta: string; texto: string }; // la ruta va completa: "/historial/dia?fecha=2027-01-07"

type AccionMemoria =
  | { tipo: "entro"; cuenta: string; recuerdo: Recuerdo; ahora: number }
  | { tipo: "llego"; hoy: Hoy | null }
  | { tipo: "noLlego" }
  | { tipo: "empezar"; hoy: Hoy; ahora: string }
  | { tipo: "editar"; borrador: Borrador }
  | { tipo: "descartar"; diaSemana: number }
  | { tipo: "cambioDeSerie"; cambio: Cambio } // del que tienes abierto, pero hecho en el Historial
  | { tipo: "llegoDia"; dia: DiaLeido }
  | { tipo: "guardado"; aviso?: Aviso; borrador?: Borrador }
  | { tipo: "visto" }
  | AccionCola
  | Accion;

function reducirMemoria(memoria: Memoria, accion: AccionMemoria): Memoria {
  const { enCurso, cola, borradores } = memoria;

  switch (accion.tipo) {
    case "entro": {
      const { cuenta, recuerdo, ahora } = accion;
      if (memoria.cuenta === cuenta) return memoria;
      // Empieza con lo suyo. Si en otra ventana entró otra cuenta, nada de lo que había aquí es de ella.
      return { ...VACIA, cuenta, enCurso: retomar(recuerdo, ahora), cola: retomarCola(recuerdo.envios) };
    }

    case "llego": {
      const { hoy } = accion;
      if (!hoy) return { ...memoria, respuesta: "llego" };
      // Al volver a una pantalla que seguía montada, repite lo que mostraba. Puede ser más viejo.
      if (memoria.hoy && hoy.leidoEn < memoria.hoy.leidoEn) return memoria;
      return {
        ...memoria,
        respuesta: "llego",
        hoy,
        enCurso: sincronizar(enCurso, cola, hoy),
        cola: reducirCola(cola, { tipo: "reintentar" }), // si llegaron datos, puede que ya haya señal
      };
    }

    case "noLlego":
      return { ...memoria, respuesta: "fallo" };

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
        hoy: null, // lo que se recordaba pudo cambiar: que no se vea mientras llega lo nuevo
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
  hoy: null,
  enCurso: null,
  cola: COLA_VACIA,
  borradores: [],
  aviso: null,
};

const Contexto = createContext<[Memoria, (accion: AccionMemoria) => void] | null>(null);

export function ProveedorMemoria({ children }: { children: ReactNode }) {
  const [memoria, despachar] = useReducer(reducirMemoria, VACIA);
  const { cuenta, enCurso, cola } = memoria;
  useEnvios(cola, despachar);

  // Por separado: si tienes la app en dos pestañas, la que no tiene nada pendiente no borra lo de la otra.
  useEffect(() => {
    if (cuenta) copiarEnvios(cuenta, cola.envios);
  }, [cuenta, cola.envios]);
  useEffect(() => {
    if (cuenta) copiarEnCurso(cuenta, enCurso);
  }, [cuenta, enCurso]);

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

// Dice de quién es la sesión. La primera vez recupera lo que esa cuenta dejó copiado en este navegador.
export function useEntrar() {
  const { despachar } = useMemoria();
  return useCallback(
    (cuenta: string) => despachar({ tipo: "entro", cuenta, recuerdo: recordar(cuenta), ahora: Date.now() }),
    [despachar],
  );
}

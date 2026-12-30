import { aplicarAgua, type CambioAgua } from "./agua";
import {
  COLA_VACIA,
  crearEnvio,
  encolar,
  reducirCola,
  retomarCola,
  type AccionCola,
  type Cola,
} from "./cola";
import {
  conLoHecho,
  pasarDeDia,
  SIN_COPIAS,
  type Copiada,
  type Copias,
  type Lectura,
  type Leido,
} from "./copias";
import { anotar, armarHoy, pasarPagina, recibir, type Cuaderno } from "./cuaderno";
import { aplicar, cambioDe, reducir, type Accion, type Cambio } from "./entrenamiento";
import { diaEnBogota } from "./fechas";
import { ponerAlDia, type DiaLeido } from "./historial";
import type { Hoy } from "./hoy";
import type { Recuerdo } from "./recuerdo";
import type { Borrador } from "./rutina";
import { abrir, retomar, sincronizar, type EnCurso } from "./sincronizar";

// Lo que la app recuerda mientras está abierta. Todas las pantallas dibujan lo que hay aquí, y lo que responde la base
// entra por "llego". De casi todo queda además una copia en el navegador, porque al recargar la página esto se pierde.
export type Memoria = {
  cuenta: string | null; // de quién es todo esto; null: todavía no se sabe
  recordada: string | null; // la misma, si ya había entrado antes en este navegador: hay copias que mostrar
  respuesta: "espera" | "llego" | "sinRed"; // la primera de la base. "sinRed": la app se abrió sin señal
  // Lo último que se sabe de tus días: lo que llegó de ella o, mientras responde, la copia que quedó aquí. Null si aún
  // no tienes rutina. Undefined si no se sabe.
  cuaderno: Cuaderno | null | undefined;
  copias: Copias; // lo mismo, de las demás pestañas
  pedidas: Record<Lectura, number>; // a qué hora se pidió lo que hay de cada una
  fallos: Record<Lectura, number>; // cuántas veces seguidas no se ha podido poner al día
  enCurso: EnCurso | null;
  cola: Cola; // lo que confirmaste y todavía no llega a la base
  borradores: Borrador[]; // los días de la rutina que cambiaste y no has guardado
  guardados: number; // cuántas veces guardaste algo en Ajustes o en el Historial
  aviso: Aviso | null; // lo que acabas de guardar, y en qué pantalla decírtelo
};

type Aviso = { ruta: string; texto: string }; // la ruta va completa: "/historial/dia?fecha=2027-01-07"

export type AccionMemoria =
  | { tipo: "entro"; cuenta: string; recuerdo: Recuerdo; ahora: number }
  | ({ tipo: "llego"; pedidaEn: number } & Leido)
  | { tipo: "noLlego"; lectura: Lectura }
  | { tipo: "hayRed" } // volvió la señal, en la app que se abrió sin ella
  | { tipo: "volvio"; ahora: number } // a la app, que seguía abierta: puede ser otro día
  | { tipo: "soltar"; lectura: Copiada | null; ahora: number }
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

export const VACIA: Memoria = {
  cuenta: null,
  recordada: null,
  respuesta: "espera",
  cuaderno: undefined,
  copias: SIN_COPIAS,
  pedidas: todas(0),
  fallos: todas(0),
  enCurso: null,
  cola: COLA_VACIA,
  borradores: [],
  guardados: 0,
  aviso: null,
};

function todas(valor: number): Record<Lectura, number> {
  return { hoy: valor, historial: valor, progreso: valor, ajustes: valor };
}

export function reducirMemoria(antes: Memoria, accion: AccionMemoria): Memoria {
  let memoria = pasar(antes, accion);
  // Se cerró el que tenías abierto: lo que hiciste en él queda en las copias.
  if (antes.enCurso && antes.enCurso.hoy.fecha !== memoria.enCurso?.hoy.fecha) {
    memoria = { ...memoria, copias: conLoHecho(memoria.copias, antes.enCurso) };
  }
  const { enCurso, cuaderno } = memoria;
  if (!enCurso || !cuaderno || (enCurso === antes.enCurso && cuaderno === antes.cuaderno)) return memoria;
  // Lo que llevas del entrenamiento va también al cuaderno, que es lo que verás mañana si no hay señal.
  return { ...memoria, cuaderno: anotar(cuaderno, enCurso.hoy.fecha, enCurso.entrenamiento) };
}

function pasar(memoria: Memoria, accion: AccionMemoria): Memoria {
  const { cuaderno, copias, fallos, enCurso, cola, borradores } = memoria;

  switch (accion.tipo) {
    case "entro": {
      const { cuenta, recuerdo, ahora } = accion;
      if (memoria.cuenta === cuenta) return memoria;
      const hoy = diaEnBogota(new Date(ahora));
      // Empieza con lo suyo. Si en otra ventana entró otra cuenta, nada de lo que había aquí es de ella.
      const suya = {
        ...(memoria.cuenta === null ? memoria : { ...VACIA, recordada: cuenta }),
        cuenta,
        copias: conLoHecho(pasarDeDia(recuerdo.copias, hoy), recuerdo.enCurso),
        enCurso: retomar(recuerdo, ahora),
        cola: retomarCola(recuerdo.envios),
      };
      if (!recuerdo.cuaderno) return suya;
      const deHoy = pasarPagina(recuerdo.cuaderno, hoy);
      return { ...suya, cuaderno: deHoy, enCurso: sincronizar(suya.enCurso, suya.cola, armarHoy(deHoy), ahora) };
    }

    case "llego": {
      const { lectura, pedidaEn } = accion;
      // Se pidió antes que lo que ya hay, o antes de tu último cambio: está más viejo.
      if (pedidaEn <= memoria.pedidas[lectura]) return memoria;
      const alDia: Memoria = {
        ...memoria,
        pedidas: { ...memoria.pedidas, [lectura]: pedidaEn },
        fallos: { ...yaResponde(fallos), [lectura]: 0 },
        cola: reducirCola(cola, { tipo: "reintentar" }), // si llegaron datos, puede que ya haya señal
      };
      if (accion.lectura !== "hoy") return { ...alDia, copias: { ...copias, [lectura]: accion.datos } };

      const llegado = accion.datos.cuaderno;
      const nuevo = llegado && recibir(cuaderno ?? null, llegado, cola);
      if (!nuevo || nuevo === cuaderno) return { ...alDia, respuesta: "llego", cuaderno: nuevo };
      return { ...alDia, respuesta: "llego", cuaderno: nuevo, enCurso: sincronizar(enCurso, cola, armarHoy(nuevo)) };
    }

    case "noLlego":
      return { ...memoria, fallos: { ...fallos, [accion.lectura]: fallos[accion.lectura] + 1 } };

    case "hayRed":
      return { ...memoria, respuesta: "llego" };

    case "volvio": {
      const { ahora } = accion;
      const hoy = diaEnBogota(new Date(ahora));
      const alDia = { ...memoria, copias: pasarDeDia(copias, hoy) };
      const deHoy = cuaderno && pasarPagina(cuaderno, hoy);
      if (!deHoy || deHoy === cuaderno) return alDia;
      return { ...alDia, cuaderno: deHoy, enCurso: sincronizar(enCurso, cola, armarHoy(deHoy), ahora) };
    }

    // Guardaste algo, y lo que ya venía en camino puede no traerlo. La pestaña en la que estás además suelta su copia:
    // así espera a que llegue lo nuevo en vez de mostrar por un momento lo de antes.
    case "soltar": {
      const { lectura, ahora } = accion;
      return { ...memoria, pedidas: todas(ahora), copias: lectura ? { ...copias, [lectura]: null } : copias };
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
      return { ...memoria, fallos: yaResponde(fallos), cola: reducirCola(cola, accion) };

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
        cuaderno: undefined, // lo que se recordaba pudo cambiar: que no se vea mientras llega lo nuevo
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

// La base volvió. Con un solo fallo, a las pestañas que esperaban les toca preguntar enseguida.
function yaResponde({ hoy, historial, progreso, ajustes }: Memoria["fallos"]): Memoria["fallos"] {
  const uno = (fallos: number) => Math.min(fallos, 1);
  return { hoy: uno(hoy), historial: uno(historial), progreso: uno(progreso), ajustes: uno(ajustes) };
}

// Si hay que decir que una pestaña no se pudo poner al día. El primer fallo se calla: al volver a la app, el teléfono
// tarda un momento en recuperar la señal.
export function noSePudo({ fallos }: Pick<Memoria, "fallos">, lectura: Lectura) {
  return fallos[lectura] > 1;
}

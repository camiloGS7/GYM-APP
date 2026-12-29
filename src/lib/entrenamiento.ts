import type { Grupo } from "./ejercicios";
import type { Fecha } from "./fechas";
import type { Objetivo } from "./rutina";

// Las reglas de un entrenamiento en curso. Son funciones puras: reciben datos, devuelven
// datos nuevos y no tocan nada más. Por eso se pueden probar sin abrir la app.

export type Serie = {
  pesoKg: number | null; // null: sin anotar, o el ejercicio no usa peso
  repeticiones: number;
  rir: number | null;
};

// Lo que cabe en una serie. La base tiene límites iguales o más amplios.
export const LIMITES_SERIE = { pesoKg: [0, 999], repeticiones: [1, 100], rir: [0, 4] } as const;

// El id lo crea el teléfono. Si envía la serie dos veces, la base reconoce que es la misma.
export type SerieHecha = Serie & { id: string; confirmadaEn: string };

// Uno de tu catálogo, con lo que hiciste la última vez
export type EjercicioConocido = {
  id: string;
  nombre: string;
  grupo: Grupo;
  usaPeso: boolean;
  saltoKg: number; // cuánto cambian el peso los botones − y +
  nota: string | null; // la fija: sale siempre que lo haces
  anteriores: Serie[]; // vacío si nunca lo has hecho
};

export type EjercicioPlaneado = EjercicioConocido & Objetivo;

export type EjercicioEnCurso = EjercicioPlaneado & {
  sustituyeA: { id: string; nombre: string } | null; // el planeado, si hoy haces este en su lugar
  notaDeHoy: string | null;
  hechas: SerieHecha[];
};

export type Entrenamiento = {
  nombre: string;
  recupera: Fecha | null; // el día perdido que cumple, si recuperas una falta
  ejercicios: EjercicioEnCurso[]; // en el orden en que los haces
  iniciadoEn: string | null;
  terminadoEn: string | null; // null: sigue en curso
  actual: number; // posición del ejercicio en pantalla
  corrigiendo: number | null; // posición de la serie que se corrige
  despues: string[]; // los ejercicios que dejaste para después, el primero que retomas va primero
  descanso: Descanso | null; // null: no estás descansando
};

// Se guarda la hora en que termina y no cuánto falta: así sigue bien aunque bloquees el teléfono. En milisegundos.
export type Descanso = { hasta: number; total: number };

export const DESCANSO = 120_000;

// Solo trae la que cambió. Null: la borraste.
type Notas = { siempre?: string | null; hoy?: string | null };

// Lo que haces en la pantalla. La hora y el id de una serie nueva vienen de fuera, porque una función
// pura no puede inventarlos.
export type Accion =
  | { tipo: "confirmar"; serie: Serie; id: string; ahora: string }
  | { tipo: "corregir"; posicion: number }
  | { tipo: "quitar" } // la serie que corriges
  | { tipo: "alargar"; ms: number; ahora: number } // el descanso; con menos, lo acortas
  | { tipo: "seguir" } // termina el descanso y, si ya acabaste el ejercicio, pasa al que falta
  | { tipo: "cambiar"; por: EjercicioConocido } // hacer otro en lugar del que está en pantalla
  | { tipo: "posponer" }
  | { tipo: "volver"; id: string } // a uno que dejaste para después
  | ({ tipo: "anotar" } & Notas)
  | { tipo: "terminar"; ahora: string }
  | { tipo: "retomar" };

// Lo que una acción cambia en la base
export type Cambio =
  | { tipo: "serie"; ejercicioId: string; serie: SerieHecha } // nueva o corregida
  | { tipo: "quitar"; serieId: string }
  | { tipo: "plan"; ejercicios: Omit<EjercicioEnCurso, "hechas">[] } // qué haces hoy y en qué orden
  | ({ tipo: "nota"; ejercicioId: string } & Notas)
  | { tipo: "terminar"; terminadoEn: string | null };

export function empezar(
  nombre: string,
  planeados: EjercicioPlaneado[],
  recupera: Fecha | null,
  iniciadoEn: string | null,
): Entrenamiento {
  const ejercicios = planeados.map((planeado) => ({ ...planeado, sustituyeA: null, notaDeHoy: null, hechas: [] }));
  return { nombre, recupera, ejercicios, iniciadoEn, terminadoEn: null, ...EN_PANTALLA, actual: 0 };
}

// Lo que solo se sabe en este dispositivo
const EN_PANTALLA = { corrigiendo: null, despues: [], descanso: null };

export function estaCompleto(ejercicio: EjercicioEnCurso) {
  return ejercicio.hechas.length >= ejercicio.series;
}

// La serie que toca: la que se corrige o, si no, la primera sin hacer.
export function posicionActiva({ ejercicios, actual, corrigiendo }: Entrenamiento) {
  return corrigiendo ?? ejercicios[actual].hechas.length;
}

// Devuelve -1 cuando ya no falta ninguno.
export function siguientePendiente({ ejercicios }: Pick<Entrenamiento, "ejercicios">) {
  return ejercicios.findIndex((ejercicio) => !estaCompleto(ejercicio));
}

// Lo que hay en la base, listo para seguir en el primer ejercicio que falte. Si no falta ninguno, en el último.
export function reabrir(guardado: Omit<Entrenamiento, "actual" | keyof typeof EN_PANTALLA>): Entrenamiento {
  const pendiente = siguientePendiente(guardado);
  const actual = pendiente < 0 ? guardado.ejercicios.length - 1 : pendiente;
  return { ...guardado, ...EN_PANTALLA, actual };
}

// Las del plan, o las que hiciste si son más. Puede pasar si confirmas en dos dispositivos.
export function cuantasSeries({ series, hechas }: EjercicioEnCurso) {
  return Math.max(series, hechas.length);
}

export function contarSeries({ ejercicios }: Entrenamiento) {
  return {
    hechas: ejercicios.reduce((suma, { hechas }) => suma + hechas.length, 0),
    total: ejercicios.reduce((suma, ejercicio) => suma + cuantasSeries(ejercicio), 0),
  };
}

// Lo que levantaste. "kg" suma, serie por serie, el peso por las repeticiones.
export type Cifras = { kg: number; repeticiones: number; series: number };

export function sumar(series: Pick<Serie, "pesoKg" | "repeticiones">[]): Cifras {
  return {
    kg: series.reduce((suma, { pesoKg, repeticiones }) => suma + (pesoKg ?? 0) * repeticiones, 0),
    repeticiones: series.reduce((suma, { repeticiones }) => suma + repeticiones, 0),
    series: series.length,
  };
}

// Las cifras del resumen
export function resumir({ ejercicios, iniciadoEn }: Pick<Entrenamiento, "ejercicios" | "iniciadoEn">) {
  const series = ejercicios.flatMap(({ hechas }) => hechas);
  // Hasta la última serie y no hasta que tocas Terminar, por si se te olvidó.
  const fin = Math.max(...series.map(({ confirmadaEn }) => Date.parse(confirmadaEn)));
  const minutos = iniciadoEn && series.length > 0 ? Math.round((fin - Date.parse(iniciadoEn)) / 60_000) : null;
  return { minutos: minutos === null ? null : Math.max(1, minutos), ...sumar(series) };
}

// Null si no cambia nada en la base: moverse entre ejercicios es cosa de la pantalla.
export function cambioDe(estado: Entrenamiento, accion: Accion): Cambio | null {
  const { ejercicios, actual, corrigiendo } = estado;
  const ejercicio = ejercicios[actual];
  const corregida = corrigiendo === null ? undefined : ejercicio.hechas[corrigiendo];
  // El entrenamiento se crea en la base con la primera serie, que lleva el plan entero. Antes de ella no hay
  // qué cambiar allá.
  const existe = contarSeries(estado).hechas > 0;

  switch (accion.tipo) {
    case "confirmar": {
      if (!corregida && estaCompleto(ejercicio)) return null;
      // Al corregir, sigue siendo la misma serie y conserva la hora en que la hiciste.
      const { id, confirmadaEn } = corregida ?? { id: accion.id, confirmadaEn: accion.ahora };
      return { tipo: "serie", ejercicioId: ejercicio.id, serie: { ...accion.serie, id, confirmadaEn } };
    }

    case "quitar":
      return corregida ? { tipo: "quitar", serieId: corregida.id } : null;

    case "cambiar":
    case "posponer":
    case "volver": {
      const nuevo = reducir(estado, accion);
      return existe && nuevo !== estado ? { tipo: "plan", ejercicios: nuevo.ejercicios } : null;
    }

    case "anotar": {
      const { siempre } = accion;
      const hoy = existe ? accion.hoy : undefined;
      if (siempre === undefined && hoy === undefined) return null;
      return { tipo: "nota", ejercicioId: ejercicio.id, siempre, hoy };
    }

    case "terminar":
      return { tipo: "terminar", terminadoEn: accion.ahora };

    case "retomar":
      return { tipo: "terminar", terminadoEn: null };

    default:
      return null;
  }
}

// Hace el cambio sobre lo que hay. Repetirlo da lo mismo que hacerlo una vez.
export function aplicar(estado: Entrenamiento, cambio: Cambio): Entrenamiento {
  switch (cambio.tipo) {
    case "serie":
      return conEjercicio(estado, cambio.ejercicioId, ({ hechas }) => {
        const posicion = hechas.findIndex(({ id }) => id === cambio.serie.id);
        return { hechas: posicion < 0 ? [...hechas, cambio.serie] : hechas.with(posicion, cambio.serie) };
      });

    case "quitar": {
      const suyo = estado.ejercicios.find(({ hechas }) => hechas.some(({ id }) => id === cambio.serieId));
      if (!suyo) return estado;
      const sinElla = conEjercicio(estado, suyo.id, ({ hechas }) => {
        return { hechas: hechas.filter(({ id }) => id !== cambio.serieId) };
      });
      // Era la única: el día queda otra vez sin hacer, así que tampoco está terminado.
      return contarSeries(sinElla).hechas > 0 ? sinElla : { ...sinElla, terminadoEn: null };
    }

    case "plan": {
      const enElPlan = cambio.ejercicios.map((planeado) => {
        return { ...planeado, hechas: estado.ejercicios.find(({ id }) => id === planeado.id)?.hechas ?? [] };
      });
      // Los que ya no están se quitan, salvo que en otro dispositivo les hayas hecho alguna serie.
      const conSeries = estado.ejercicios.filter(({ id, hechas }) => {
        return hechas.length > 0 && !cambio.ejercicios.some((planeado) => planeado.id === id);
      });
      return { ...estado, ejercicios: [...enElPlan, ...conSeries] };
    }

    case "nota": {
      const { siempre, hoy } = cambio;
      return conEjercicio(estado, cambio.ejercicioId, ({ nota, notaDeHoy }) => {
        return { nota: siempre === undefined ? nota : siempre, notaDeHoy: hoy === undefined ? notaDeHoy : hoy };
      });
    }

    case "terminar":
      return { ...estado, terminadoEn: cambio.terminadoEn };
  }
}

function conEjercicio(
  estado: Entrenamiento,
  id: string,
  cambiar: (ejercicio: EjercicioEnCurso) => Partial<EjercicioEnCurso>,
): Entrenamiento {
  const ejercicios = estado.ejercicios.map((ejercicio) => {
    return ejercicio.id === id ? { ...ejercicio, ...cambiar(ejercicio) } : ejercicio;
  });
  return { ...estado, ejercicios };
}

// Recibe el estado y lo que pasó, y devuelve el estado siguiente.
export function reducir(estado: Entrenamiento, accion: Accion): Entrenamiento {
  const { ejercicios, actual } = estado;

  switch (accion.tipo) {
    case "confirmar": {
      const cambio = cambioDe(estado, accion);
      if (!cambio) return estado;
      const nuevo = { ...aplicar(estado, cambio), corrigiendo: null };
      // Corregir una serie no es hacer otra, y después de la última no hay para qué esperar.
      const descansas = estado.corrigiendo === null && siguientePendiente(nuevo) >= 0;
      const hasta = Date.parse(accion.ahora) + DESCANSO;
      return { ...nuevo, descanso: descansas ? { hasta, total: DESCANSO } : null };
    }

    case "alargar": {
      if (!estado.descanso) return estado;
      const { hasta, total } = estado.descanso;
      const falta = Math.max(1000, hasta - accion.ahora + accion.ms);
      return { ...estado, descanso: { hasta: accion.ahora + falta, total: Math.max(total, falta) } };
    }

    case "seguir": {
      const descansado = estado.descanso ? { ...estado, descanso: null } : estado;
      const pendiente = siguientePendiente(estado);
      if (pendiente < 0 || !estaCompleto(ejercicios[actual])) return descansado;
      return pasarA(descansado, ejercicios[pendiente], ejercicios);
    }

    case "corregir": {
      const existe = accion.posicion in ejercicios[actual].hechas;
      return existe ? { ...estado, corrigiendo: accion.posicion, descanso: null } : estado;
    }

    case "cambiar":
      return sustituir(estado, accion.por);

    case "posponer":
      return posponer(estado);

    case "volver":
      return volver(estado, accion.id);

    case "anotar": {
      const { siempre, hoy } = accion;
      return aplicar(estado, { tipo: "nota", ejercicioId: ejercicios[actual].id, siempre, hoy });
    }

    default: {
      const cambio = cambioDe(estado, accion);
      return cambio ? { ...aplicar(estado, cambio), corrigiendo: null, descanso: null } : estado;
    }
  }
}

// Deja los ejercicios en ese orden y pone este en la pantalla. Si lo habías dejado para después, ya no.
function pasarA(estado: Entrenamiento, ejercicio: EjercicioEnCurso, ejercicios: EjercicioEnCurso[]): Entrenamiento {
  return {
    ...estado,
    ejercicios,
    actual: ejercicios.indexOf(ejercicio),
    corrigiendo: null,
    despues: estado.despues.filter((id) => id !== ejercicio.id),
  };
}

// El que harías si dejas para después el que está en pantalla. Undefined si no falta ningún otro.
export function siguienteSiPospones({ ejercicios, actual, despues }: Entrenamiento) {
  const otros = ejercicios.filter((ejercicio, i) => i !== actual && !estaCompleto(ejercicio));
  return otros.find(({ id }) => !despues.includes(id)) ?? otros.find(({ id }) => id === despues[0]);
}

// Los que dejas para después van justo detrás del que haces: al terminarlo, sigue el primero de ellos.
function posponer(estado: Entrenamiento): Entrenamiento {
  const { ejercicios, actual } = estado;
  const este = ejercicios[actual];
  const siguiente = siguienteSiPospones(estado);
  if (!siguiente || estaCompleto(este)) return estado;

  const despues = [...estado.despues.filter((id) => id !== siguiente.id), este.id];
  return pasarA({ ...estado, despues }, siguiente, enOrden(ejercicios, [siguiente.id, ...despues]));
}

// Vuelve a uno que habías dejado. El que estaba en pantalla queda justo detrás.
function volver(estado: Entrenamiento, id: string): Entrenamiento {
  const { ejercicios, actual, despues } = estado;
  const ejercicio = ejercicios.find((otro) => otro.id === id);
  if (!ejercicio || ejercicio === ejercicios[actual] || estaCompleto(ejercicio)) return estado;
  return pasarA(estado, ejercicio, enOrden(ejercicios, [id, ejercicios[actual].id, ...despues]));
}

// Primero los que ya terminaste, después estos y al final los demás, que siguen como estaban.
function enOrden(ejercicios: EjercicioEnCurso[], ids: string[]) {
  const lugar = (ejercicio: EjercicioEnCurso) => {
    if (estaCompleto(ejercicio)) return -1;
    return ids.includes(ejercicio.id) ? ids.indexOf(ejercicio.id) : ids.length;
  };
  return ejercicios.toSorted((a, b) => lugar(a) - lugar(b));
}

// El de tu rutina: él mismo o el que sustituye
function planeadoDe({ id, nombre, sustituyeA }: EjercicioEnCurso) {
  return sustituyeA ?? { id, nombre };
}

// Los que puedes hacer en lugar del que está en pantalla: del mismo músculo y que no estén ya en el día.
// Primero el de tu rutina, si ya lo habías cambiado; después, los que has hecho alguna vez.
export function sustitutosDe({ ejercicios, actual }: Entrenamiento, alternativas: EjercicioConocido[]) {
  const ejercicio = ejercicios[actual];
  const planeado = planeadoDe(ejercicio).id;
  const ocupados = ejercicios.filter((otro) => otro === ejercicio || planeadoDe(otro).id !== planeado);
  const lugar = ({ id, anteriores }: EjercicioConocido) => (id === planeado ? 0 : anteriores.length > 0 ? 1 : 2);

  return alternativas
    .filter(({ id, grupo }) => grupo === ejercicio.grupo && !ocupados.some((ocupado) => ocupado.id === id))
    .toSorted((a, b) => lugar(a) - lugar(b) || a.nombre.localeCompare(b.nombre, "es"));
}

// Cambia el que está en pantalla, solo por hoy. Si ya le hiciste series se queda con ellas, y el otro hace las
// que faltaban.
function sustituir(estado: Entrenamiento, por: EjercicioConocido): Entrenamiento {
  const { ejercicios, actual } = estado;
  const sale = ejercicios[actual];
  const faltan = sale.series - sale.hechas.length;
  if (faltan <= 0 || por.id === sale.id) return estado;

  const seVa = sale.hechas.length === 0;
  const nota = seVa ? sale.notaDeHoy : null; // para que no se pierda lo que anotaste
  const planeado = planeadoDe(sale);
  const yaEstaba = ejercicios.find(({ id }) => id === por.id); // lo dejaste a medias por este, y vuelves a él
  const entra: EjercicioEnCurso = yaEstaba
    ? { ...yaEstaba, series: cuantasSeries(yaEstaba) + faltan, notaDeHoy: yaEstaba.notaDeHoy ?? nota }
    : {
        ...por,
        series: faltan,
        repsMin: sale.repsMin,
        repsMax: sale.repsMax,
        sustituyeA: por.id === planeado.id ? null : planeado,
        notaDeHoy: nota,
        hechas: [],
      };

  const nuevos = ejercicios.flatMap((ejercicio) => {
    if (ejercicio === yaEstaba) return [];
    if (ejercicio !== sale) return [ejercicio];
    return seVa ? [entra] : [{ ...sale, series: sale.hechas.length }, entra];
  });
  return pasarA(estado, entra, nuevos);
}

// La serie de la última vez que sirve de guía para esta posición.
// Si hoy haces más series que entonces, vale la última de aquel día.
export function serieAnterior({ anteriores }: Pick<EjercicioConocido, "anteriores">, posicion: number) {
  return anteriores.at(Math.min(posicion, anteriores.length - 1));
}

// El peso y las repeticiones que aparecen ya escritos en el panel.
export function precargar(ejercicio: EjercicioEnCurso, corrigiendo: number | null): Serie {
  if (corrigiendo !== null) return ejercicio.hechas[corrigiendo];

  const anterior = serieAnterior(ejercicio, ejercicio.hechas.length);
  const reciente = ejercicio.hechas.at(-1);
  if (!reciente) {
    return {
      pesoKg: anterior?.pesoKg ?? null,
      repeticiones: anterior?.repeticiones ?? ejercicio.repsMin,
      rir: null,
    };
  }

  // Si hoy cambiaste el peso, las repeticiones de la última vez ya no sirven de guía.
  const mismoPeso = anterior?.pesoKg === reciente.pesoKg;
  return {
    pesoKg: reciente.pesoKg,
    repeticiones: mismoPeso ? anterior.repeticiones : reciente.repeticiones,
    rir: null,
  };
}

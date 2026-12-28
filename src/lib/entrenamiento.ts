import type { Fecha } from "./fechas";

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

export type EjercicioPlaneado = {
  id: string;
  nombre: string;
  series: number;
  repsMin: number;
  repsMax: number;
  usaPeso: boolean;
  saltoKg: number; // cuánto cambian el peso los botones − y +
  nota: string | null;
  anteriores: Serie[]; // las de la última vez; vacío si nunca lo has hecho
};

export type EjercicioEnCurso = EjercicioPlaneado & { hechas: SerieHecha[] };

export type Entrenamiento = {
  nombre: string;
  recupera: Fecha | null; // el día perdido que cumple, si recuperas una falta
  ejercicios: EjercicioEnCurso[];
  iniciadoEn: string | null;
  terminadoEn: string | null; // null: sigue en curso
  actual: number; // posición del ejercicio en pantalla
  corrigiendo: number | null; // posición de la serie que se corrige
};

// Lo que haces en la pantalla. La hora y el id de una serie nueva vienen de fuera, porque una función
// pura no puede inventarlos.
export type Accion =
  | { tipo: "confirmar"; serie: Serie; id: string; ahora: string }
  | { tipo: "corregir"; posicion: number }
  | { tipo: "quitar" } // la serie que corriges
  | { tipo: "siguiente" }
  | { tipo: "terminar"; ahora: string }
  | { tipo: "retomar" };

// Lo que una acción cambia en la base
export type Cambio =
  | { tipo: "serie"; ejercicioId: string; serie: SerieHecha } // nueva o corregida
  | { tipo: "quitar"; serieId: string }
  | { tipo: "terminar"; terminadoEn: string | null };

export function empezar(
  nombre: string,
  planeados: EjercicioPlaneado[],
  recupera: Fecha | null,
  iniciadoEn: string,
): Entrenamiento {
  const ejercicios = planeados.map((ejercicio) => ({ ...ejercicio, hechas: [] }));
  return { nombre, recupera, ejercicios, iniciadoEn, terminadoEn: null, actual: 0, corrigiendo: null };
}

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
export function reabrir(guardado: Omit<Entrenamiento, "actual" | "corrigiendo">): Entrenamiento {
  const pendiente = siguientePendiente(guardado);
  return { ...guardado, actual: pendiente < 0 ? guardado.ejercicios.length - 1 : pendiente, corrigiendo: null };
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

// Null si no cambia nada en la base: moverse entre ejercicios es cosa de la pantalla.
export function cambioDe({ ejercicios, actual, corrigiendo }: Entrenamiento, accion: Accion): Cambio | null {
  const ejercicio = ejercicios[actual];
  const corregida = corrigiendo === null ? undefined : ejercicio.hechas[corrigiendo];

  switch (accion.tipo) {
    case "confirmar": {
      if (!corregida && estaCompleto(ejercicio)) return null;
      // Al corregir, sigue siendo la misma serie y conserva la hora en que la hiciste.
      const { id, confirmadaEn } = corregida ?? { id: accion.id, confirmadaEn: accion.ahora };
      return { tipo: "serie", ejercicioId: ejercicio.id, serie: { ...accion.serie, id, confirmadaEn } };
    }
    case "quitar":
      return corregida ? { tipo: "quitar", serieId: corregida.id } : null;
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
  if (cambio.tipo === "terminar") return { ...estado, terminadoEn: cambio.terminadoEn };

  const ejercicios = estado.ejercicios.map((ejercicio) => {
    const { hechas } = ejercicio;
    if (cambio.tipo === "quitar") return { ...ejercicio, hechas: hechas.filter(({ id }) => id !== cambio.serieId) };
    if (ejercicio.id !== cambio.ejercicioId) return ejercicio;
    const posicion = hechas.findIndex(({ id }) => id === cambio.serie.id);
    return { ...ejercicio, hechas: posicion < 0 ? [...hechas, cambio.serie] : hechas.with(posicion, cambio.serie) };
  });
  return { ...estado, ejercicios };
}

// Recibe el estado y lo que pasó, y devuelve el estado siguiente.
export function reducir(estado: Entrenamiento, accion: Accion): Entrenamiento {
  const cambio = cambioDe(estado, accion);
  if (cambio) return { ...aplicar(estado, cambio), corrigiendo: null };

  if (accion.tipo === "corregir" && estado.ejercicios[estado.actual].hechas[accion.posicion]) {
    return { ...estado, corrigiendo: accion.posicion };
  }
  const pendiente = siguientePendiente(estado);
  if (accion.tipo === "siguiente" && pendiente >= 0) return { ...estado, actual: pendiente, corrigiendo: null };
  return estado;
}

// La serie de la última vez que sirve de guía para esta posición.
// Si hoy haces más series que entonces, vale la última de aquel día.
export function serieAnterior({ anteriores }: EjercicioPlaneado, posicion: number) {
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

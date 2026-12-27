// Las reglas de un entrenamiento en curso. Son funciones puras: reciben datos, devuelven
// datos nuevos y no tocan nada más. Por eso se pueden probar sin abrir la app.

export type Serie = {
  pesoKg: number | null; // null: sin anotar, o el ejercicio no usa peso
  repeticiones: number;
  rir: number | null;
};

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

export type EjercicioEnCurso = EjercicioPlaneado & { hechas: Serie[] };

export type Entrenamiento = {
  nombre: string;
  recupera: string | null; // el día perdido que cumple, si recuperas una falta
  ejercicios: EjercicioEnCurso[];
  actual: number; // posición del ejercicio en pantalla
  corrigiendo: number | null; // posición de la serie que se corrige
};

export type Accion =
  | { tipo: "confirmar"; serie: Serie }
  | { tipo: "corregir"; posicion: number }
  | { tipo: "siguiente" };

export function empezar(
  nombre: string,
  planeados: EjercicioPlaneado[],
  recupera: string | null = null,
): Entrenamiento {
  const ejercicios = planeados.map((ejercicio) => ({ ...ejercicio, hechas: [] }));
  return { nombre, recupera, ejercicios, actual: 0, corrigiendo: null };
}

export function estaCompleto(ejercicio: EjercicioEnCurso) {
  return ejercicio.hechas.length >= ejercicio.series;
}

// La serie que toca: la que se corrige o, si no, la primera sin hacer.
export function posicionActiva({ ejercicios, actual, corrigiendo }: Entrenamiento) {
  return corrigiendo ?? ejercicios[actual].hechas.length;
}

// Devuelve -1 cuando ya no falta ninguno.
export function siguientePendiente({ ejercicios }: Entrenamiento) {
  return ejercicios.findIndex((ejercicio) => !estaCompleto(ejercicio));
}

export function contarSeries({ ejercicios }: Entrenamiento) {
  return {
    hechas: ejercicios.reduce((suma, { hechas }) => suma + hechas.length, 0),
    total: ejercicios.reduce((suma, { series }) => suma + series, 0),
  };
}

// Recibe el estado y lo que pasó, y devuelve el estado siguiente.
export function reducir(estado: Entrenamiento, accion: Accion): Entrenamiento {
  const { ejercicios, actual, corrigiendo } = estado;
  const ejercicio = ejercicios[actual];

  switch (accion.tipo) {
    case "confirmar": {
      if (corrigiendo === null && estaCompleto(ejercicio)) return estado;
      const hechas = ejercicio.hechas.toSpliced(posicionActiva(estado), 1, accion.serie);
      return {
        ...estado,
        corrigiendo: null,
        ejercicios: ejercicios.with(actual, { ...ejercicio, hechas }),
      };
    }

    case "corregir":
      if (!ejercicio.hechas[accion.posicion]) return estado;
      return { ...estado, corrigiendo: accion.posicion };

    case "siguiente": {
      const pendiente = siguientePendiente(estado);
      if (pendiente < 0) return estado;
      return { ...estado, actual: pendiente, corrigiendo: null };
    }
  }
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

import { limpiar } from "./ejercicios";
import { sumarDias, type Fecha } from "./fechas";
import { conMayuscula, nombreDelDia } from "./formato";

// Las reglas para editar la semana. Son funciones puras y las usan los dos lados: la pantalla, para
// mostrarte lo que va a cambiar, y el servidor, para cambiarlo.

export type Objetivo = { series: number; repsMin: number; repsMax: number };
export type EjercicioDelDia = Objetivo & { ejercicioId: string };

export type Dia = {
  diaSemana: number; // 1 es lunes y 7, domingo
  nombre: string; // vacío si nunca se lo pusiste
  esDescanso: boolean; // si lo es, guarda sus ejercicios por si vuelves a entrenar ese día
  ejercicios: EjercicioDelDia[]; // en orden
};

// Los mismos límites que tiene la base
export const LIMITES = { series: [1, 20], repeticiones: [1, 100] } as const;
export const LARGO_NOMBRE_DIA = 30;
export const EJERCICIOS_POR_DIA = 30;

const OBJETIVO_INICIAL: Objetivo = { series: 3, repsMin: 8, repsMax: 12 };

// Así empieza quien todavía no tiene rutina. De lunes a domingo, en ese orden.
export const SEMANA_VACIA: Dia[] = [1, 2, 3, 4, 5, 6, 7].map((diaSemana) => {
  return { diaSemana, nombre: "", esDescanso: true, ejercicios: [] };
});

// Cómo se escribe cada día en la dirección: /ajustes/rutina/miercoles
export const RUTAS = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"];

// Desde cuándo vale lo que guardas: desde hoy o, si hoy ya entrenaste, desde mañana. Así lo que
// hiciste queda junto a la rutina con la que lo hiciste.
export function inicioDelCambio(hoy: Fecha, yaEntrenaste: boolean, ultimaVersion?: Fecha): Fecha {
  const desde = yaEntrenaste ? sumarDias(hoy, 1) : hoy;
  // Si la última versión empieza mañana, el cambio va en esa y no en una anterior a ella.
  return ultimaVersion && ultimaVersion > desde ? ultimaVersion : desde;
}

// Un día que se entrena siempre tiene nombre: si no le pusiste uno, el suyo es "Lunes".
export function comoSeGuarda(dia: Dia): Dia {
  const nombre = limpiar(dia.nombre);
  if (nombre || dia.esDescanso) return { ...dia, nombre };
  return { ...dia, nombre: conMayuscula(nombreDelDia(dia.diaSemana)) };
}

function mismoObjetivo(a: Objetivo, b: Objetivo) {
  return a.series === b.series && a.repsMin === b.repsMin && a.repsMax === b.repsMax;
}

export function mismoDia(a: Dia, b: Dia) {
  return (
    a.nombre === b.nombre &&
    a.esDescanso === b.esDescanso &&
    mismoOrden(a.ejercicios, b.ejercicios) &&
    a.ejercicios.every((ejercicio, i) => mismoObjetivo(ejercicio, b.ejercicios[i]))
  );
}

const buscar = (lista: EjercicioDelDia[], id: string) => lista.find(({ ejercicioId }) => ejercicioId === id);

function mismoOrden(a: EjercicioDelDia[], b: EjercicioDelDia[]) {
  return a.length === b.length && a.every(({ ejercicioId }, i) => ejercicioId === b[i].ejercicioId);
}

// Con cuántas series y repeticiones entra un ejercicio a un día: las que ya tiene en otro o 3 de 8 a 12.
export function objetivoInicial(semana: Dia[], ejercicioId: string): Objetivo {
  const yaPlaneado = buscar(semana.flatMap(({ ejercicios }) => ejercicios), ejercicioId);
  const { series, repsMin, repsMax } = yaPlaneado ?? OBJETIVO_INICIAL;
  return { series, repsMin, repsMax };
}

const clave = ({ nombre }: Dia) => nombre.trim().toLowerCase();

// Los otros días de entrenamiento con ese mismo nombre
export function tocayosDe(semana: Dia[], dia: Dia) {
  return semana.filter((otro) => {
    return otro.diaSemana !== dia.diaSemana && !otro.esDescanso && clave(dia) !== "" && clave(otro) === clave(dia);
  });
}

export type Cambio =
  | { tipo: "nombre"; antes: string; ahora: string }
  | { tipo: "agregar"; ejercicioId: string; ahora: Objetivo }
  | { tipo: "quitar"; ejercicioId: string }
  | { tipo: "objetivo"; ejercicioId: string; antes: Objetivo; ahora: Objetivo }
  | { tipo: "orden" };

export type Gemelo = {
  dia: Dia; // cómo quedaría
  cambios: Cambio[]; // en qué se diferencia de como está
};

// Si cambias la Pierna del lunes, ¿qué cambiaría en la del jueves? Copia solo lo que acabas de
// editar: si el jueves ya tenía otras series o un ejercicio de más, los conserva. Devuelve solo los
// días en los que cambiaría algo.
export function gemelosDe(semana: Dia[], antes: Dia, ahora: Dia): Gemelo[] {
  if (antes.esDescanso || ahora.esDescanso || ahora.ejercicios.length === 0) return [];
  return tocayosDe(semana, antes)
    .map((dia) => copiarCambios(dia, antes, ahora))
    .filter(({ cambios }) => cambios.length > 0);
}

function copiarCambios(gemelo: Dia, antes: Dia, ahora: Dia): Gemelo {
  const cambios: Cambio[] = [];
  let { nombre, ejercicios } = gemelo;

  if (ahora.nombre !== antes.nombre && ahora.nombre !== nombre) {
    cambios.push({ tipo: "nombre", antes: nombre, ahora: ahora.nombre });
    nombre = ahora.nombre;
  }

  for (const nuevo of ahora.ejercicios) {
    const { ejercicioId } = nuevo;
    const previo = buscar(antes.ejercicios, ejercicioId);
    const suyo = buscar(ejercicios, ejercicioId);

    if (!previo && !suyo) {
      ejercicios = [...ejercicios, nuevo];
      cambios.push({ tipo: "agregar", ejercicioId, ahora: nuevo });
    } else if (previo && suyo) {
      // Las series por un lado y las repeticiones por otro: se copia lo que tocaste
      const tocoReps = previo.repsMin !== nuevo.repsMin || previo.repsMax !== nuevo.repsMax;
      const { repsMin, repsMax } = tocoReps ? nuevo : suyo;
      const series = previo.series === nuevo.series ? suyo.series : nuevo.series;
      const queda = { ejercicioId, series, repsMin, repsMax };
      if (mismoObjetivo(suyo, queda)) continue;
      ejercicios = ejercicios.map((ejercicio) => (ejercicio === suyo ? queda : ejercicio));
      cambios.push({ tipo: "objetivo", ejercicioId, antes: suyo, ahora: queda });
    }
  }

  for (const { ejercicioId } of antes.ejercicios) {
    if (buscar(ahora.ejercicios, ejercicioId) || !buscar(ejercicios, ejercicioId)) continue;
    ejercicios = ejercicios.filter((ejercicio) => ejercicio.ejercicioId !== ejercicioId);
    cambios.push({ tipo: "quitar", ejercicioId });
  }

  // El orden se copia solo si los dos días lo tenían igual
  if (mismoOrden(gemelo.ejercicios, antes.ejercicios)) {
    const lugar = ({ ejercicioId }: EjercicioDelDia) => {
      return ahora.ejercicios.findIndex((ejercicio) => ejercicio.ejercicioId === ejercicioId);
    };
    ejercicios = ejercicios.toSorted((a, b) => lugar(a) - lugar(b));

    const seQuedan = antes.ejercicios.filter(({ ejercicioId }) => buscar(ahora.ejercicios, ejercicioId));
    const yaEstaban = ahora.ejercicios.filter(({ ejercicioId }) => buscar(antes.ejercicios, ejercicioId));
    if (!mismoOrden(seQuedan, yaEstaban)) cambios.push({ tipo: "orden" });
  }

  return { dia: { ...gemelo, nombre, ejercicios }, cambios };
}

// Un día a medio editar: cómo estaba cuando empezaste y cómo lo vas dejando
export type Borrador = { antes: Dia; ahora: Dia };

// Si el día cambió mientras lo editabas, porque lo guardaste desde otro dispositivo o archivaste uno
// de sus ejercicios, pone tus cambios encima de lo más reciente.
export function ponerAlDia({ antes, ahora }: Borrador, reciente: Dia): Borrador {
  if (mismoDia(antes, reciente)) return { antes, ahora };
  const { dia } = copiarCambios(reciente, antes, ahora);
  const esDescanso = ahora.esDescanso === antes.esDescanso ? reciente.esDescanso : ahora.esDescanso;
  return { antes: reciente, ahora: { ...dia, esDescanso } };
}

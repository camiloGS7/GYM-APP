import type { DiaSemana } from "./asistencia";
import { contarSeries, type EjercicioConocido, type EjercicioPlaneado, type Entrenamiento } from "./entrenamiento";
import type { Fecha } from "./fechas";

export type DiaPlaneado = { nombre: string; ejercicios: EjercicioPlaneado[] };

// Todo lo que necesita la pantalla Hoy. De la base llega como estaría el día si no hubieras entrenado, con
// lo que llevas aparte. "conEntrenamiento" los junta.
export type Hoy = {
  usuario: { id: string; nombre: string }; // de quién es
  fecha: Fecha;
  leidoEn: number; // a qué hora del servidor se leyó, para saber cuál es más reciente
  esEjemplo: boolean;
  racha: number;
  mejorRacha: number;
  semana: DiaSemana[];
  plan: DiaPlaneado | null; // null: hoy no hay nada que hacer
  sinEjercicios: string | null; // hoy es "Pierna", pero todavía no le pones ejercicios
  falta: (DiaPlaneado & { fecha: Fecha }) | null; // lo que puedes recuperar hoy
  manana: DiaPlaneado | null; // null: mañana toca descanso
  entrenamiento: Entrenamiento | null; // null: hoy no has confirmado ninguna serie
  // Ejercicios de los mismos músculos, por si cambias alguno. Llegan con lo demás porque en el gimnasio puede
  // no haber señal.
  alternativas: EjercicioConocido[];
};

// En el navegador puede quedar lo de ayer o, si entró otra cuenta, lo de otra persona.
export function esElMismoDia(a: Hoy, b: Hoy): boolean {
  return a.fecha === b.fecha && a.usuario.id === b.usuario.id;
}

// El día, con lo que llevas hecho. Cuenta desde la primera serie, sin esperar a que termines.
export function conEntrenamiento(hoy: Hoy, entrenamiento: Entrenamiento | null): Hoy {
  if (!entrenamiento || contarSeries(entrenamiento).hechas === 0) return { ...hoy, entrenamiento: null };

  const { nombre, recupera, ejercicios } = entrenamiento;
  const cumplido = recupera ?? hoy.fecha;
  const estado = hoy.semana.find(({ fecha }) => fecha === cumplido)?.estado;
  const suma = estado === "hoy" || estado === "recuperar"; // entrenar en un descanso no suma
  return {
    ...hoy,
    // Si cambias la rutina a mitad del entrenamiento, hoy sigue siendo lo que empezaste.
    plan: recupera ? null : { nombre, ejercicios },
    falta: recupera ? { nombre, ejercicios, fecha: recupera } : null,
    racha: hoy.racha + (suma ? 1 : 0),
    semana: hoy.semana.map((dia) =>
      dia.fecha === cumplido ? { ...dia, estado: recupera ? "recuperado" : "hecho" } : dia,
    ),
    entrenamiento,
  };
}

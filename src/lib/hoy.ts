import type { DiaSemana } from "./asistencia";
import { contarSeries, type EjercicioPlaneado, type Entrenamiento } from "./entrenamiento";
import type { Fecha } from "./fechas";

export type DiaPlaneado = { nombre: string; ejercicios: EjercicioPlaneado[] };

// Todo lo que necesita la pantalla Hoy
export type Hoy = {
  fecha: Fecha;
  esEjemplo: boolean;
  racha: number;
  semana: DiaSemana[];
  plan: DiaPlaneado | null; // null: hoy toca descanso
  falta: (DiaPlaneado & { fecha: Fecha }) | null; // lo que puedes recuperar hoy
  manana: DiaPlaneado | null; // null: mañana toca descanso
  entrenamiento: {
    nombre: string;
    recupera: Fecha | null;
    hechas: number;
    total: number;
    terminado: boolean;
  } | null; // null: hoy no has confirmado ninguna serie
};

// Lo que dice la base más lo que llevas hecho en el navegador.
export function conEntrenamiento(hoy: Hoy, entrenamiento: Entrenamiento, terminado: boolean): Hoy {
  const { nombre, recupera } = entrenamiento;
  const { hechas, total } = contarSeries(entrenamiento);
  if (hechas === 0) return hoy;

  const conAvance = { ...hoy, entrenamiento: { nombre, recupera, hechas, total, terminado } };
  if (!terminado) return conAvance;

  const cumplido = recupera ?? hoy.fecha;
  return {
    ...conAvance,
    racha: hoy.racha + 1,
    semana: hoy.semana.map((dia) =>
      dia.fecha === cumplido ? { ...dia, estado: recupera ? "recuperado" : "hecho" } : dia,
    ),
  };
}

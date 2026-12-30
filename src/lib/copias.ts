import type { AjustesAgua } from "./agua";
import type { AjustesAvisos } from "./avisos";
import type { Cuaderno } from "./cuaderno";
import type { Ejercicio } from "./ejercicios";
import { contarSeries } from "./entrenamiento";
import type { Fecha } from "./fechas";
import { conElDia, ultimaHora, type Historial } from "./historial";
import { conSusSeries, type Progreso } from "./progreso";
import type { Dia } from "./rutina";
import type { EnCurso } from "./sincronizar";

// Lo que cada pestaña le pregunta a la base. El nombre es también el de su dirección: "/api/progreso".
export type Lecturas = {
  hoy: { usuario: { id: string; nombre: string }; cuaderno: Cuaderno | null }; // null: aún no tienes rutina
  historial: Historial;
  progreso: Progreso;
  ajustes: Ajustes;
};

export type Lectura = keyof Lecturas;

export type Ajustes = {
  usuarioId: string;
  hoy: Fecha;
  leidoEn: number; // a qué hora del servidor se leyó
  semana: Dia[]; // de lunes a domingo
  catalogo: Ejercicio[]; // con los archivados
  sinRutina: boolean; // todavía no guardas ningún día
  esEjemplo: boolean;
  desde: Fecha; // cuándo empezaría a valer un cambio. Si hoy ya entrenaste, mañana
  agua: AjustesAgua;
  avisos: {
    ajustes: AjustesAvisos;
    activo: boolean; // a este navegador le llegan
    clave: string; // la pública: el navegador solo acepta los avisos firmados con su pareja
  };
};

// Una lectura con su nombre: { lectura: "progreso", datos: … }
export type Leido<L extends Lectura = Lectura> = { [Una in L]: { lectura: Una; datos: Lecturas[Una] } }[L];

// Lo último que llegó para cada pestaña. Se ve al instante, y la base lo reemplaza en cuanto responde. De Hoy no hay
// una aquí porque tiene el cuaderno, que además sabe seguir sin señal.
export type Copias = { [L in Copiada]: Lecturas[L] | null };
export type Copiada = Exclude<Lectura, "hoy">;

export const SIN_COPIAS: Copias = { historial: null, progreso: null, ajustes: null };

// El calendario y la semana se cuentan hasta hoy, así que cada día empiezan en el suyo. No pasan hacia atrás, igual que
// el cuaderno: si el reloj del teléfono está mal, manda el día que dijo el servidor.
export function pasarDeDia(copias: Copias, hoy: Fecha): Copias {
  const { historial, progreso, ajustes } = copias;
  if ([historial, progreso, ajustes].every((copia) => !copia || copia.hoy >= hoy)) return copias;
  return { historial: hasta(historial, hoy), progreso: hasta(progreso, hoy), ajustes: hasta(ajustes, hoy) };
}

function hasta<Copia extends { hoy: Fecha }>(copia: Copia | null, hoy: Fecha) {
  return copia && copia.hoy < hoy ? { ...copia, hoy } : copia;
}

// Suma lo que entrenaste en este navegador después de que se leyeron. Sin esto, al abrir mañana el Historial, el día de
// hoy se vería por un momento como una falta.
export function conLoHecho(copias: Copias, enCurso: EnCurso | null): Copias {
  const { historial, progreso } = copias;
  if (!enCurso || contarSeries(enCurso.entrenamiento).hechas === 0) return copias;
  const ultima = Date.parse(ultimaHora(enCurso.entrenamiento));
  const leFalta = ({ usuarioId, leidoEn }: Historial | Progreso) => {
    return usuarioId === enCurso.hoy.usuario.id && leidoEn < ultima;
  };
  return {
    ...copias,
    historial: historial && leFalta(historial) ? conElDia(historial, enCurso) : historial,
    progreso: progreso && leFalta(progreso) ? conSusSeries(progreso, enCurso) : progreso,
  };
}

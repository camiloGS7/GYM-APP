import { diaDeLaSemana, domingoDe, lunesDe, sumarDias, type Fecha } from "./fechas";

// Qué tocaba cada día, las faltas y la racha. Nada de esto se guarda: sale de la rutina y de
// los entrenamientos, así que al corregir un día pasado todo lo demás se corrige solo.

export type EstadoDia =
  | "sin-datos" // anterior a tu primera rutina, y sin entrenar
  | "hecho"
  | "recuperado" // se hizo otro día de la misma semana
  | "descanso"
  | "hoy"
  | "futuro"
  | "recuperar" // faltaste, pero la semana no ha terminado
  | "perdido";

export type DiaSemana = { fecha: Fecha; estado: EstadoDia };

export type DiaRutina = {
  diaSemana: number;
  nombre: string;
  esDescanso: boolean;
  ejercicios: number; // cuántos tiene
};

// Cada cambio de la rutina es una versión nueva, que vale hasta que empieza la siguiente.
export type Rutina<Dia extends DiaRutina = DiaRutina> = { vigenteDesde: Fecha; dias: Dia[] };

export type Registro = {
  hoy: Fecha;
  rutinas: Rutina[]; // de la más antigua a la más nueva
  cubiertos: Map<Fecha, Fecha>; // día programado → día en que se hizo
};

// Los días que entrenaste, listos para preguntar por el que cumplen
export function registroDe(
  { hoy, rutinas, entrenamientos }: {
    hoy: Fecha;
    rutinas: Rutina[];
    entrenamientos: { fecha: Fecha; cubreFecha: Fecha }[];
  },
): Registro {
  return { hoy, rutinas, cubiertos: new Map(entrenamientos.map(({ fecha, cubreFecha }) => [cubreFecha, fecha])) };
}

export function planDe<Dia extends DiaRutina>(rutinas: Rutina<Dia>[], fecha: Fecha) {
  const rutina = rutinas.findLast(({ vigenteDesde }) => vigenteDesde <= fecha);
  return rutina?.dias.find(({ diaSemana }) => diaSemana === diaDeLaSemana(fecha));
}

// Las que valen ese día o después
export function vigentesDesde<Dia extends DiaRutina>(rutinas: Rutina<Dia>[], fecha: Fecha) {
  return rutinas.slice(Math.max(0, rutinas.findLastIndex(({ vigenteDesde }) => vigenteDesde <= fecha)));
}

// Un día que todavía no tiene ejercicios no cuenta: no hay nada que hacer ni que faltar.
export function seEntrena({ esDescanso, ejercicios }: DiaRutina) {
  return !esDescanso && ejercicios > 0;
}

// Gana la primera condición que se cumpla.
export function estadoDe(fecha: Fecha, { hoy, rutinas, cubiertos }: Registro): EstadoDia {
  const hechoEl = cubiertos.get(fecha);
  if (hechoEl) return hechoEl === fecha ? "hecho" : "recuperado";

  const plan = planDe(rutinas, fecha);
  if (!plan) return "sin-datos";
  if (!seEntrena(plan)) return "descanso";
  if (fecha === hoy) return "hoy";
  if (fecha > hoy) return "futuro";
  return hoy <= domingoDe(fecha) ? "recuperar" : "perdido";
}

export function semanaDe(registro: Registro): DiaSemana[] {
  const lunes = lunesDe(registro.hoy);
  return Array.from({ length: 7 }, (_, i) => {
    const fecha = sumarDias(lunes, i);
    return { fecha, estado: estadoDe(fecha, registro) };
  });
}

// Entrenamientos programados que llevas sin perder ninguno, contando hacia atrás desde hoy.
// Lo pendiente y lo que aún puedes recuperar ni suma ni corta.
export function contarRacha(registro: Registro) {
  let racha = 0;
  for (let fecha = registro.hoy; ; fecha = sumarDias(fecha, -1)) {
    const estado = estadoDe(fecha, registro);
    if (estado === "sin-datos" || estado === "perdido") return racha;
    if (sumaALaRacha(fecha, registro)) racha++;
  }
}

// La más larga que has tenido
export function mejorRacha(registro: Registro) {
  let mejor = 0;
  let racha = 0;
  const [primera] = registro.rutinas;
  for (let fecha = primera?.vigenteDesde ?? registro.hoy; fecha <= registro.hoy; fecha = sumarDias(fecha, 1)) {
    if (estadoDe(fecha, registro) === "perdido") racha = 0;
    if (sumaALaRacha(fecha, registro)) mejor = Math.max(mejor, ++racha);
  }
  return mejor;
}

// Entrenar en un día de descanso se ve en el calendario, pero no suma.
function sumaALaRacha(fecha: Fecha, registro: Registro) {
  const plan = planDe(registro.rutinas, fecha);
  return registro.cubiertos.has(fecha) && plan !== undefined && seEntrena(plan);
}

// La falta que puedes recuperar hoy. Hace falta que hoy sea descanso y que no hayas entrenado:
// es una falta por día de descanso. Si debes varias, sale la más antigua.
export function faltaPorRecuperar(registro: Registro): Fecha | null {
  const { hoy, rutinas, cubiertos } = registro;
  const plan = planDe(rutinas, hoy);
  if (!plan || seEntrena(plan)) return null;
  if ([...cubiertos.values()].includes(hoy)) return null;
  return semanaDe(registro).find(({ estado }) => estado === "recuperar")?.fecha ?? null;
}

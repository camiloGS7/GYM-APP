import { estadoDe, planDe, registroDe, seEntrena, type EstadoDia, type Registro, type Rutina } from "./asistencia";
import { vaAdelante, type Cola } from "./cola";
import { contarSeries, empezar, resumir, serieAnterior, type Entrenamiento } from "./entrenamiento";
import { diasDelMes, domingoDe, mesDe, sumarDias, type Fecha, type Mes } from "./fechas";
import { escribirDia, partesDelDia, plural } from "./formato";
import type { DiaPlaneado } from "./hoy";
import { sincronizar, type EnCurso } from "./sincronizar";

// El calendario y las faltas. Igual que la racha, salen de la rutina y de los entrenamientos: lo único que
// se guarda aparte es por qué faltaste.

export const MOTIVOS = {
  enfermedad: "Enfermedad",
  lesion: "Lesión",
  viaje: "Viaje",
  estudio: "Estudio",
  trabajo: "Trabajo",
  cansancio: "Cansancio",
  otro: "Otro",
};

export type Motivo = keyof typeof MOTIVOS;
export const LISTA_MOTIVOS = Object.keys(MOTIVOS) as Motivo[];
export const LARGO_DETALLE = 200;

export type MotivoDeFalta = { fecha: Fecha; motivo: Motivo; detalle: string | null };

// Lo que necesita el calendario. Las series no vienen: se leen al abrir un día.
export type Historial = {
  usuarioId: string;
  hoy: Fecha;
  leidoEn: number; // a qué hora del servidor se leyó
  esEjemplo: boolean;
  rutinas: Rutina[]; // de la más antigua a la más nueva
  entrenamientos: { fecha: Fecha; cubreFecha: Fecha; nombre: string }[]; // en el orden en que los hiciste
  motivos: MotivoDeFalta[];
};

export type Dia = {
  fecha: Fecha;
  estado: EstadoDia;
  nombre: string | null; // "Pierna". Null si no tocaba nada
  hechoEl: Fecha | null;
};

export function diaDe(historial: Historial, fecha: Fecha, registro = registroDe(historial)): Dia {
  const hecho = historial.entrenamientos.find(({ cubreFecha }) => cubreFecha === fecha);
  const plan = planDe(historial.rutinas, fecha);
  return {
    fecha,
    estado: estadoDe(fecha, registro),
    nombre: hecho?.nombre ?? (plan && seEntrena(plan) ? plan.nombre : null),
    hechoEl: hecho?.fecha ?? null,
  };
}

export function verMes(historial: Historial, mes: Mes): Dia[] {
  const registro = registroDe(historial);
  return diasDelMes(mes).map((fecha) => diaDe(historial, fecha, registro));
}

// El calendario empieza donde empiezan tus datos.
export function primerMes({ hoy, rutinas, entrenamientos }: Historial): Mes {
  const inicios = [...rutinas.map(({ vigenteDesde }) => vigenteDesde), ...entrenamientos.map((dia) => dia.cubreFecha)];
  return mesDe(inicios.reduce((a, b) => (a < b ? a : b), hoy));
}

// El último que entrenaste
export function ultimoDia({ entrenamientos }: Historial) {
  return entrenamientos.at(-1)?.cubreFecha ?? null;
}

// "19 de 20". Lo que todavía puedes recuperar no cuenta en contra.
export function contarMes(dias: Dia[]) {
  const cumplidos = dias.filter(({ estado }) => estado === "hecho" || estado === "recuperado").length;
  return { cumplidos, total: cumplidos + dias.filter(({ estado }) => estado === "perdido").length };
}

export function esFalta({ estado }: Dia) {
  return estado === "perdido" || estado === "recuperar" || estado === "recuperado";
}

// "Viaje. Perdido", "Estudio. Recuperado el 13"
export function describirFalta({ fecha, estado, hechoEl }: Dia, motivo?: Motivo) {
  const porque = motivo && MOTIVOS[motivo];
  let resultado = "Perdido";
  if (hechoEl) resultado = `Recuperado el ${partesDelDia(hechoEl).numero}`;
  if (estado === "recuperar") resultado = `Puedes recuperarlo hasta el ${escribirDia(domingoDe(fecha))}`;
  if (estado === "perdido" && !porque) return "Sin motivo. Perdido";
  return porque ? `${porque}. ${resultado}` : resultado;
}

// "Pierna, 16 series en 54 min". Los que registraste después no tienen duración.
export function describirHecho({ esEjemplo, entrenamiento }: DiaHecho) {
  const { minutos } = resumir(entrenamiento);
  const series = plural(contarSeries(entrenamiento).hechas, "serie");
  const duracion = minutos === null ? "" : ` en ${minutos} min`;
  return `${entrenamiento.nombre}, ${series}${duracion}${esEjemplo ? " · Ejemplo" : ""}`;
}

// Una serie que añades después lleva la hora de la última, para que la duración no cambie.
export function ultimaHora({ ejercicios }: Entrenamiento) {
  const horas = ejercicios.flatMap(({ hechas }) => hechas.map(({ confirmadaEn }) => confirmadaEn));
  return horas.reduce((a, b) => (a > b ? a : b));
}

// Los días en que pudiste hacer lo de una falta y no lo anotaste: ese mismo o un descanso de después, en la
// misma semana. Hoy no está, porque lo de hoy se registra entrenando.
export function diasParaRegistrar(registro: Registro, falta: Fecha): Fecha[] {
  const { hoy, rutinas, cubiertos } = registro;
  const estado = estadoDe(falta, registro);
  if (estado !== "perdido" && estado !== "recuperar") return [];

  const ocupados = new Set(cubiertos.values());
  const dias: Fecha[] = [];
  for (let fecha = falta; fecha <= domingoDe(falta) && fecha < hoy; fecha = sumarDias(fecha, 1)) {
    const plan = planDe(rutinas, fecha);
    const cabe = fecha === falta || (plan !== undefined && !seEntrena(plan));
    if (cabe && !ocupados.has(fecha)) dias.push(fecha);
  }
  return dias;
}

// Qué tocaba en una falta y en qué días pudiste hacerlo
export type FaltaLeida = { plan: DiaPlaneado; dias: Fecha[] };

// El entrenamiento que falta por registrar, con todas sus series como la última vez. La hora no se sabe.
export function prellenar({ nombre, ejercicios: planeados }: DiaPlaneado): Entrenamiento {
  const vacio = empezar(nombre, planeados, null, null);
  const ejercicios = vacio.ejercicios.map((ejercicio) => {
    const hechas = Array.from({ length: ejercicio.series }, (_, i) => {
      const { pesoKg = null, repeticiones = ejercicio.repsMin } = serieAnterior(ejercicio, i) ?? {};
      // El id solo sirve para distinguirlas en la pantalla: los de verdad los pone el servidor.
      return { id: `${ejercicio.id}-${i}`, pesoKg, repeticiones, rir: null, confirmadaEn: "" };
    });
    return { ...ejercicio, hechas };
  });
  return { ...vacio, ejercicios };
}

// Lo que viaja para guardarlo: solo las series. Qué tocaba ese día ya lo sabe el servidor.
export function empacarSeries({ ejercicios }: Entrenamiento) {
  return ejercicios
    .filter(({ hechas }) => hechas.length > 0)
    .map(({ id, hechas }) => ({
      ejercicioId: id,
      series: hechas.map(({ pesoKg, repeticiones, rir }) => ({ pesoKg, repeticiones, rir })),
    }));
}

// Lo que hiciste para cumplir un día, tal como está en la base
export type DiaLeido = {
  usuarioId: string;
  fecha: Fecha; // el día programado
  leidoEn: number;
  hecho: DiaHecho | null;
};
export type DiaHecho = { fecha: Fecha; esEjemplo: boolean; entrenamiento: Entrenamiento };

// El que tienes abierto en este navegador, si es el que cumple ese día
export function abiertoPara(enCurso: EnCurso | null, usuarioId: string, fecha: Fecha) {
  if (!enCurso || enCurso.hoy.usuario.id !== usuarioId) return null;
  return (enCurso.entrenamiento.recupera ?? enCurso.hoy.fecha) === fecha ? enCurso : null;
}

// Al abrir ese día en el Historial, el de este navegador recibe lo que hiciste en otro dispositivo.
export function ponerAlDia(enCurso: EnCurso | null, cola: Cola, { usuarioId, fecha, leidoEn, hecho }: DiaLeido) {
  const abierto = abiertoPara(enCurso, usuarioId, fecha);
  if (!abierto || (hecho && hecho.fecha !== abierto.hoy.fecha)) return enCurso;
  // Al volver a una pantalla que seguía montada, repite lo que mostraba. Puede ser más viejo.
  if (leidoEn < abierto.hoy.leidoEn) return enCurso;
  return sincronizar(abierto, cola, { ...abierto.hoy, leidoEn, entrenamiento: hecho?.entrenamiento ?? null });
}

// Lo último que se sabe de ese día: lo de este navegador, si la base todavía no lo tiene, o lo de la base.
export function loUltimo(leido: DiaLeido, enCurso: EnCurso | null, cola: Cola): DiaHecho | null {
  const abierto = abiertoPara(enCurso, leido.usuarioId, leido.fecha);
  if (!abierto || !vaAdelante(cola, abierto.hoy.fecha, leido.leidoEn)) return leido.hecho;

  const { hoy, entrenamiento } = abierto;
  if (contarSeries(entrenamiento).hechas === 0) return null;
  return { fecha: hoy.fecha, esEjemplo: false, entrenamiento };
}

// Lo mismo para el calendario y para Progreso. Si la base ya tiene todo, devuelve los mismos datos.
export function conEnCurso<Datos extends Pick<Historial, "usuarioId" | "leidoEn" | "entrenamientos">>(
  historial: Datos,
  enCurso: EnCurso | null,
  cola: Cola,
): Datos {
  return estaAdelante(enCurso, cola, historial) ? conElDia(historial, enCurso) : historial;
}

// Si lo que llevas en este navegador es de esa cuenta y no estaba en la base cuando se leyó
export function estaAdelante(
  enCurso: EnCurso | null,
  cola: Cola,
  { usuarioId, leidoEn }: Pick<Historial, "usuarioId" | "leidoEn">,
): enCurso is EnCurso {
  return enCurso?.hoy.usuario.id === usuarioId && vaAdelante(cola, enCurso.hoy.fecha, leidoEn);
}

// Pone lo que hiciste en un entrenamiento en lugar de lo que hubiera ese día.
export function conElDia<Datos extends Pick<Historial, "entrenamientos">>(
  historial: Datos,
  { hoy, entrenamiento }: EnCurso,
): Datos {
  const entrenamientos = historial.entrenamientos.filter(({ fecha }) => fecha !== hoy.fecha);
  if (contarSeries(entrenamiento).hechas > 0) {
    const { nombre, recupera } = entrenamiento;
    entrenamientos.push({ fecha: hoy.fecha, cubreFecha: recupera ?? hoy.fecha, nombre });
  }
  return { ...historial, entrenamientos };
}

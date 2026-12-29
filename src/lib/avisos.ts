import { metaDeAgua, sumarAgua, type AjustesAgua, type Toma } from "./agua";
import { diaDeLaSemana, diaEnBogota, instanteEnBogota, sumarDias, type Fecha, type Hora } from "./fechas";
import { conMayuscula, escribirNumero, nombreDelDia, plural } from "./formato";
import type { Hoy } from "./hoy";

// Cuándo avisar y qué dice cada aviso. Con estas reglas el servidor decide qué envía, y la pantalla de Avisos te
// muestra cómo quedará.

export type AjustesAvisos = {
  entreno: boolean;
  entrenoHora: Hora;
  agua: boolean;
  aguaDesde: Hora;
  aguaHasta: Hora;
  aguaCada: number; // horas entre un aviso y el siguiente
};

// Con esto empieza cada cuenta
export const AVISOS_INICIALES: AjustesAvisos = {
  entreno: true,
  entrenoHora: "07:00",
  agua: true,
  aguaDesde: "09:00",
  aguaHasta: "20:00",
  aguaCada: 2,
};

// Los mismos límites que tiene la base
export const LIMITES_CADA = [1, 6] as const;

export function mismosAvisos(unos: AjustesAvisos, otros: AjustesAvisos) {
  return (Object.keys(unos) as (keyof AjustesAvisos)[]).every((campo) => unos[campo] === otros[campo]);
}

// Con los de fábrica: 9:00, 11:00, 13:00, 15:00, 17:00 y 19:00
export function horasDeAgua({ aguaDesde, aguaHasta, aguaCada }: AjustesAvisos): Hora[] {
  const [primera, minutos] = aguaDesde.split(":");
  const horas: Hora[] = [];
  for (let hora = Number(primera); hora < 24; hora += aguaCada) {
    horas.push(`${String(hora).padStart(2, "0")}:${minutos}`);
  }
  return horas.filter((hora) => hora <= aguaHasta);
}

export type Tipo = "entreno" | "agua";

// Un aviso, en su día y a su hora. Si el teléfono está apagado o sin señal, le puede llegar hasta que venza.
export type Cita = { tipo: Tipo; instante: Date; vence: Date };

// Cuánto se puede atrasar en salir, por ejemplo si el servidor se estaba reiniciando. Más tarde ya no sirve.
const MARGEN = 30 * 60_000;

function citasDe(ajustes: AjustesAvisos, fecha: Fecha): Cita[] {
  const citas: Cita[] = [];
  if (ajustes.entreno) {
    const medianoche = instanteEnBogota(sumarDias(fecha, 1), "00:00");
    citas.push({ tipo: "entreno", instante: instanteEnBogota(fecha, ajustes.entrenoHora), vence: medianoche });
  }
  if (ajustes.agua) {
    const instantes = horasDeAgua(ajustes).map((hora) => instanteEnBogota(fecha, hora));
    const cierre = new Date(instanteEnBogota(fecha, ajustes.aguaHasta).getTime() + MARGEN);
    instantes.forEach((instante, i) => citas.push({ tipo: "agua", instante, vence: instantes[i + 1] ?? cierre }));
  }
  return citas;
}

// Las que ya tocan y no se han enviado
export function porAvisar(ajustes: AjustesAvisos, avisadoHasta: Date, ahora: Date): Cita[] {
  const desde = Math.max(avisadoHasta.getTime(), ahora.getTime() - MARGEN);
  return citasDe(ajustes, diaEnBogota(ahora)).filter(({ instante }) => instante.getTime() > desde && instante <= ahora);
}

// Cuándo toca la que sigue. Null si los dos avisos están apagados.
export function proximaCita(ajustes: AjustesAvisos, ahora: Date): Date | null {
  const hoy = diaEnBogota(ahora);
  const siguientes = [hoy, sumarDias(hoy, 1)]
    .flatMap((fecha) => citasDe(ajustes, fecha))
    .map(({ instante }) => instante.getTime())
    .filter((instante) => instante > ahora.getTime());
  return siguientes.length > 0 ? new Date(Math.min(...siguientes)) : null;
}

export type Aviso = { titulo: string; texto: string };

export const AVISO_DE_PRUEBA: Aviso = {
  titulo: "Los avisos funcionan",
  texto: "Así te llegarán los de entrenamiento y agua.",
};

// Qué decirte, según cómo va tu día. Null si no hace falta: es descanso, ya entrenaste o ya cumpliste la meta.
export function avisoPara(tipo: Tipo, hoy: Hoy, agua: { tomas: Toma[]; ajustes: AjustesAgua }): Aviso | null {
  if (tipo === "entreno") {
    if (!hoy.plan || hoy.entrenamiento) return null;
    const { nombre, ejercicios } = hoy.plan;
    return avisoDeEntreno(diaDeLaSemana(hoy.fecha), nombre, ejercicios.map((ejercicio) => ejercicio.nombre));
  }
  const total = sumarAgua(agua.tomas);
  const meta = metaDeAgua(agua.ajustes, hoy);
  return total < meta ? avisoDeAgua(total, meta) : null;
}

export function avisoDeEntreno(diaSemana: number, nombre: string, ejercicios: string[]): Aviso {
  // Un día al que no le pusiste nombre se llama como el día, y "Hoy toca Lunes" no dice nada.
  const sinNombre = nombre === conMayuscula(nombreDelDia(diaSemana));
  return {
    titulo: `Hoy toca ${sinNombre ? "entrenar" : nombre}`,
    texto: `${plural(ejercicios.length, "ejercicio")}. Empieza con ${ejercicios[0]}.`,
  };
}

export function avisoDeAgua(total: number, meta: number): Aviso {
  return {
    titulo: "Hora de tomar agua",
    texto:
      total > 0
        ? `Llevas ${escribirNumero(total)} de ${escribirNumero(meta)} ml.`
        : `Hoy no has anotado agua. Tu meta es ${escribirNumero(meta)} ml.`,
  };
}

// Lo que entrega el navegador cuando le das permiso: a dónde escribirle y con qué cifrar lo que se le envía
export type Suscripcion = { endpoint: string; p256dh: string; auth: string; origen: string };

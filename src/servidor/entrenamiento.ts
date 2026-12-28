import "server-only";
import { randomUUID } from "node:crypto";
import type { Envio } from "@/lib/cola";
import { enTurno, esRepetido, type Tablas } from "./turno";

// Guarda un cambio del entrenamiento de ese día. Si llega dos veces, la segunda no cambia nada: el
// teléfono lo repite cuando no sabe si llegó. Responde falso si no se puede guardar.
export async function guardarCambio(usuarioId: string, envio: Envio): Promise<boolean> {
  if (envio.usuarioId !== usuarioId) return false; // en otra ventana del navegador entró otra cuenta
  try {
    return await enTurno(usuarioId, (t) => hacerCambio(t, usuarioId, envio));
  } catch (error) {
    // Otro entrenamiento ya cumple ese día, o el id de la serie es de otra
    if (esRepetido(error)) return false;
    throw error;
  }
}

async function hacerCambio(t: Tablas, usuarioId: string, envio: Envio) {
  const { fecha, cambio } = envio;
  const guardado = await leerGuardado(t, usuarioId, fecha);
  if (cambio.tipo === "serie") return guardarSerie(t, usuarioId, envio, cambio, guardado);
  if (!guardado) return true; // sin series no hay nada que quitar ni que terminar

  const { id, iniciadoEn } = guardado;
  if (cambio.tipo === "terminar") {
    const fin = cambio.terminadoEn === null ? null : new Date(cambio.terminadoEn);
    // Los relojes de dos dispositivos no siempre coinciden, y la base no deja terminar antes de empezar.
    const terminadoEn = fin && iniciadoEn && fin < iniciadoEn ? iniciadoEn : fin;
    await t.Entrenamiento.where({ id }).updateAndCount({ terminadoEn });
    return true;
  }

  const series = guardado.ejercicios.flatMap(({ series }) => series);
  if (!series.some((serie) => serie.id === cambio.serieId)) return true; // ya la habías quitado
  // Al quitar la única que había, el día queda otra vez sin hacer.
  if (series.length === 1) await t.Entrenamiento.where({ id }).deleteAll();
  else await t.Serie.where({ id: cambio.serieId }).deleteAll();
  return true;
}

type Guardado = Awaited<ReturnType<typeof leerGuardado>>;

function leerGuardado(t: Tablas, usuarioId: string, fecha: string) {
  return t.Entrenamiento.where({ usuarioId, fecha })
    .select("id", "iniciadoEn")
    .include("ejercicios", (ejercicios) =>
      ejercicios.select("id", "ejercicioId", "orden").include("series", (series) => series.select("id", "numero")),
    )
    .first();
}

type CambioDeSerie = Extract<Envio["cambio"], { tipo: "serie" }>;

async function guardarSerie(t: Tablas, usuarioId: string, envio: Envio, cambio: CambioDeSerie, guardado: Guardado) {
  const { id, confirmadaEn, repeticiones, rir, pesoKg } = cambio.serie;
  const datos = { repeticiones, rir, pesoKg: pesoKg === null ? null : String(pesoKg) };
  const ejercicio = guardado?.ejercicios.find(({ ejercicioId }) => ejercicioId === cambio.ejercicioId);

  if (ejercicio?.series.some((serie) => serie.id === id)) {
    await t.Serie.where({ id }).updateAndCount(datos);
    return true;
  }

  const ejercicioEntrenamientoId = ejercicio?.id ?? (await copiarPlan(t, usuarioId, envio, cambio.ejercicioId, guardado));
  if (!ejercicioEntrenamientoId) return false;
  // El número solo da el orden. Si quitas una del medio, las demás conservan el suyo.
  const numero = Math.max(0, ...(ejercicio?.series ?? []).map(({ numero }) => numero)) + 1;
  await t.Serie.create({ ...datos, id, ejercicioEntrenamientoId, numero, confirmadaEn: new Date(confirmadaEn) });
  return true;
}

// Con la primera serie crea el entrenamiento y copia el plan entero, para que un cambio de rutina no lo
// altere. Después solo añade el ejercicio que falte. Devuelve la fila del ejercicio, o null si alguno no
// es de esta cuenta.
async function copiarPlan(t: Tablas, usuarioId: string, envio: Envio, ejercicioId: string, guardado: Guardado) {
  const { fecha, cubreFecha, nombre, iniciadoEn, ejercicios } = envio;
  const faltan = guardado ? ejercicios.filter((planeado) => planeado.ejercicioId === ejercicioId) : ejercicios;

  const tuyos = await t.Ejercicio.where({ usuarioId })
    .where((ejercicio) => ejercicio.id.in(faltan.map((planeado) => planeado.ejercicioId)))
    .select("id")
    .all();
  if (tuyos.length < faltan.length) return null;

  const id = guardado?.id ?? randomUUID();
  if (!guardado) {
    await t.Entrenamiento.create({
      id,
      usuarioId,
      fecha,
      cubreFecha,
      nombre,
      iniciadoEn: iniciadoEn === null ? null : new Date(iniciadoEn),
    });
  }

  const ultimo = Math.max(0, ...(guardado?.ejercicios ?? []).map(({ orden }) => orden));
  const filas = faltan.map(({ series, ...planeado }, i) => {
    return { ...planeado, id: randomUUID(), entrenamientoId: id, seriesObjetivo: series, orden: ultimo + i + 1 };
  });
  await t.EjercicioEntrenamiento.createAndCount(filas);
  return filas.find((fila) => fila.ejercicioId === ejercicioId)?.id ?? null;
}

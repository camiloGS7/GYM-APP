import "server-only";
import { randomUUID } from "node:crypto";
import { planDe } from "@/lib/asistencia";
import { diaEnBogota, type Fecha } from "@/lib/fechas";
import { diasParaRegistrar, registroDe, type DiaLeido, type FaltaLeida, type Historial } from "@/lib/historial";
import { db } from "@/prisma/db";
import { leerEntrenamiento, leerEntrenamientos, leerPlanes, leerRutinas } from "./lecturas";
import { exigirSesion } from "./sesion";
import { enTurno, esRepetido, type Tablas } from "./turno";
import type { DiaPasado, MotivoGuardado } from "./validar";

// Todo lo que necesita el calendario, de tu primer día a hoy. Las series no: se leen al abrir un día.
export async function leerHistorial(): Promise<Historial> {
  const { id: usuarioId } = await exigirSesion();
  const ahora = new Date();
  const rutinas = await leerRutinas(db.orm.public, usuarioId);
  const entrenamientos = await leerEntrenamientos(db.orm.public, usuarioId);
  const motivos = await db.orm.public.MotivoFalta.where({ usuarioId }).select("fecha", "motivo", "detalle").all();

  return {
    usuarioId,
    hoy: diaEnBogota(ahora),
    leidoEn: ahora.getTime(),
    esEjemplo: [...rutinas, ...entrenamientos].some(({ esEjemplo }) => esEjemplo),
    rutinas,
    entrenamientos,
    motivos,
  };
}

// Lo que hiciste para cumplir ese día, aunque haya sido otro
export async function leerDia(fecha: Fecha): Promise<DiaLeido> {
  const { id: usuarioId } = await exigirSesion();
  const leidoEn = Date.now();
  const cumplido = await db.orm.public.Entrenamiento.where({ usuarioId, cubreFecha: fecha })
    .select("fecha", "esEjemplo")
    .first();
  const entrenamiento = cumplido && (await leerEntrenamiento(usuarioId, cumplido.fecha));
  return { usuarioId, fecha, leidoEn, hecho: entrenamiento && { ...cumplido, entrenamiento } };
}

// El último que entrenaste. Null si todavía no hay ninguno.
export async function leerUltimoDia(): Promise<DiaLeido | null> {
  const { id: usuarioId } = await exigirSesion();
  const ultimo = await db.orm.public.Entrenamiento.where({ usuarioId })
    .select("cubreFecha")
    .orderBy((entrenamiento) => entrenamiento.fecha.desc())
    .first();
  return ultimo && leerDia(ultimo.cubreFecha);
}

// Null si ese día no se puede registrar.
export async function leerFalta(fecha: Fecha): Promise<FaltaLeida | null> {
  const { id } = await exigirSesion();
  const { plan, dias } = await buscarFalta(db.orm.public, id, fecha);
  if (!plan || dias.length === 0) return null;
  const planes = await leerPlanes([plan.id], fecha);
  return { dias, plan: planes.get(plan.id)! };
}

async function buscarFalta(t: Tablas, usuarioId: string, fecha: Fecha) {
  const rutinas = await leerRutinas(t, usuarioId);
  const entrenamientos = await leerEntrenamientos(t, usuarioId);
  const registro = registroDe({ hoy: diaEnBogota(new Date()), rutinas, entrenamientos });
  return { plan: planDe(rutinas, fecha), dias: diasParaRegistrar(registro, fecha) };
}

// Guarda un entrenamiento que hiciste y no anotaste. Responde falso si ese día ya no es una falta.
export async function registrarDia(usuarioId: string, dia: DiaPasado): Promise<boolean> {
  try {
    return await enTurno(usuarioId, (t) => registrar(t, usuarioId, dia));
  } catch (error) {
    if (esRepetido(error)) return false;
    throw error;
  }
}

async function registrar(t: Tablas, usuarioId: string, { id, fecha, cubreFecha, ejercicios }: DiaPasado) {
  // Ya se guardó: el teléfono lo repite cuando no le llega la respuesta.
  if (await t.Entrenamiento.where({ id, usuarioId }).select("id").first()) return true;

  // Qué tocaba lo dice tu rutina, no lo que llegó. De ahí solo salen las series.
  const { plan, dias } = await buscarFalta(t, usuarioId, cubreFecha);
  if (!plan || !dias.includes(fecha)) return false;
  const planeados = await t.EjercicioRutina.where({ diaRutinaId: plan.id })
    .select("ejercicioId", "orden", "series", "repsMin", "repsMax")
    .all();
  const suyos = new Set(planeados.map(({ ejercicioId }) => ejercicioId));
  if (!ejercicios.every(({ ejercicioId }) => suyos.has(ejercicioId))) return false;

  const ahora = new Date();
  // Sin hora de inicio: no se sabe cuánto duró.
  await t.Entrenamiento.create({ id, usuarioId, fecha, cubreFecha, nombre: plan.nombre, terminadoEn: ahora });
  const filas = planeados.map(({ series, ...planeado }) => {
    return { ...planeado, seriesObjetivo: series, id: randomUUID(), entrenamientoId: id };
  });
  await t.EjercicioEntrenamiento.createAndCount(filas);

  const series = filas.flatMap((fila) => {
    const hechas = ejercicios.find(({ ejercicioId }) => ejercicioId === fila.ejercicioId)?.series ?? [];
    return hechas.map(({ pesoKg, ...serie }, i) => ({
      ...serie,
      id: randomUUID(),
      ejercicioEntrenamientoId: fila.id,
      numero: i + 1,
      pesoKg: pesoKg === null ? null : String(pesoKg),
      confirmadaEn: ahora,
    }));
  });
  await t.Serie.createAndCount(series);
  return true;
}

// Con sus series. El día queda otra vez sin hacer.
export async function borrarEntrenamiento(usuarioId: string, fecha: Fecha) {
  await enTurno(usuarioId, (t) => t.Entrenamiento.where({ usuarioId, fecha }).deleteAndCount());
}

// Por qué faltaste ese día. Sin motivo, borra el que había.
export async function guardarMotivo(usuarioId: string, { fecha, motivo, detalle }: MotivoGuardado) {
  await enTurno(usuarioId, async (t) => {
    const suyo = t.MotivoFalta.where({ usuarioId, fecha });
    if (motivo === null) {
      await suyo.deleteAll();
      return;
    }
    const fila = { motivo, detalle, esEjemplo: false }; // si era de ejemplo, pasa a ser tuyo
    if ((await suyo.updateAndCount(fila)) === 0) await t.MotivoFalta.create({ ...fila, usuarioId, fecha });
  });
}

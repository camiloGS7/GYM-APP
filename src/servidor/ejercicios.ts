import "server-only";
import type { z } from "zod";
import { NOMBRE_REPETIDO, type Ejercicio, type ErrorEjercicio } from "@/lib/ejercicios";
import { db } from "@/prisma/db";
import type { DatosDeEjercicio } from "./validar";

export async function leerCatalogo(usuarioId: string): Promise<Ejercicio[]> {
  const ejercicios = await db.orm.public.Ejercicio.where({ usuarioId })
    .select("id", "nombre", "grupo", "usaPeso", "saltoKg", "nota", "archivadoEn", "esEjemplo")
    // Las series de la última vez que lo hiciste
    .include("realizados", (realizados) =>
      realizados
        .select("id")
        .where((realizado) => realizado.series.some())
        .orderBy((realizado) => realizado.entrenamiento.fecha.desc())
        .limit(1)
        .include("series", (series) => series.select("pesoKg")),
    )
    .all();

  return ejercicios.map(({ saltoKg, nota, archivadoEn, realizados: [ultimo], ...ejercicio }) => {
    const pesos = ultimo?.series.flatMap(({ pesoKg }) => (pesoKg === null ? [] : [Number(pesoKg)]));
    return {
      ...ejercicio,
      saltoKg: Number(saltoKg),
      nota: nota ?? "",
      archivado: archivadoEn !== null,
      ultimo: pesos ? { pesoKg: pesos.length > 0 ? Math.max(...pesos) : null } : null,
    };
  });
}

type Guardado = { id: string } | { error: ErrorEjercicio };

// Sin "id" crea uno nuevo. Al cambiar uno de ejemplo, pasa a ser tuyo.
export async function guardarEjercicio(
  usuarioId: string,
  { saltoKg, nota, ...datos }: z.infer<typeof DatosDeEjercicio>,
  id?: string,
): Promise<Guardado> {
  const fila = { ...datos, saltoKg: String(saltoKg), nota: nota || null, esEjemplo: false };
  const { Ejercicio } = db.orm.public;
  try {
    if (!id) return { id: (await Ejercicio.create({ ...fila, usuarioId })).id };
    const guardados = await Ejercicio.where({ id, usuarioId }).updateAndCount(fila);
    if (guardados === 0) throw new Error("Ese ejercicio no está en el catálogo de esta cuenta.");
    return { id };
  } catch (error) {
    if (esRepetido(error)) return { error: NOMBRE_REPETIDO };
    throw error;
  }
}

// La base no deja dos con el mismo nombre. Preguntar antes no basta: entre la pregunta y el guardado
// puede llegar otro igual.
function esRepetido(error: unknown) {
  return error instanceof Error && "sqlState" in error && error.sqlState === "23505";
}

export async function recuperarEjercicio(usuarioId: string, id: string) {
  await db.orm.public.Ejercicio.where({ id, usuarioId }).updateAndCount({ archivadoEn: null });
}

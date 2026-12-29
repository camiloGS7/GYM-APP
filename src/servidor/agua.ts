import "server-only";
import { AGUA_INICIAL, type AjustesAgua } from "@/lib/agua";
import type { Fecha } from "@/lib/fechas";
import { db } from "@/prisma/db";
import { enTurno, esRepetido } from "./turno";
import type { CambioDeAgua } from "./validar";

export async function leerAgua(usuarioId: string, fecha: Fecha) {
  const tomas = await db.orm.public.Toma.where({ usuarioId, fecha })
    .select("id", "ml", "tomadaEn")
    .orderBy((toma) => toma.tomadaEn.asc())
    .all();
  return {
    tomas: tomas.map(({ tomadaEn, ...toma }) => ({ ...toma, tomadaEn: tomadaEn.toISOString() })),
    ajustes: await leerAjustesDeAgua(usuarioId),
  };
}

export async function leerAjustesDeAgua(usuarioId: string): Promise<AjustesAgua> {
  const tuyos = await db.orm.public.AjustesAgua.where({ usuarioId })
    .select("metaEntreno", "metaDescanso")
    .include("envases", (envases) => envases.select("nombre", "ml").orderBy((envase) => envase.orden.asc()))
    .first();
  return tuyos ?? AGUA_INICIAL;
}

// Guarda una toma o la deshace. Repetirlo no cambia nada: el teléfono lo hace cuando no sabe si llegó. Responde
// falso si no se puede guardar.
export async function guardarAgua(usuarioId: string, { fecha, agua }: CambioDeAgua): Promise<boolean> {
  const { Toma } = db.orm.public;
  if (agua.tipo === "deshacer") {
    await Toma.where({ id: agua.tomaId, usuarioId }).deleteAll();
    return true;
  }
  const { id, ml, tomadaEn } = agua.toma;
  try {
    await Toma.create({ id, usuarioId, fecha, ml, tomadaEn: new Date(tomadaEn) });
    return true;
  } catch (error) {
    if (!esRepetido(error)) throw error;
    return (await Toma.where({ id, usuarioId }).select("id").first()) !== null; // o el id es de otra cuenta
  }
}

export async function guardarAjustesDeAgua(usuarioId: string, { envases, ...metas }: AjustesAgua) {
  await enTurno(usuarioId, async (t) => {
    const guardados = await t.AjustesAgua.where({ usuarioId }).updateAndCount(metas);
    if (guardados === 0) await t.AjustesAgua.create({ ...metas, usuarioId });
    await t.Envase.where({ usuarioId }).deleteAll();
    await t.Envase.createAndCount(envases.map((envase, i) => ({ ...envase, usuarioId, orden: i + 1 })));
  });
}

import { z } from "zod";
import { LARGO_NOMBRE, LARGO_NOTA, limpiar, LISTA_GRUPOS, SALTOS_KG } from "../lib/ejercicios";
import { LIMITES_SERIE } from "../lib/entrenamiento";
import { diaEnBogota, lunesDe } from "../lib/fechas";
import { EJERCICIOS_POR_DIA, LARGO_NOMBRE_DIA, LIMITES } from "../lib/rutina";

// Qué forma tiene lo que se puede guardar. Cualquiera puede llamar a las acciones del servidor con
// datos inventados, sin pasar por las pantallas: lo que no cumpla esto no llega a la base.

const entre = ([minimo, maximo]: readonly [number, number]) => z.int().min(minimo).max(maximo);
const sinRepetir = <T>(lista: T[]) => new Set(lista).size === lista.length;

const EjerciciosDelDia = z
  .array(
    z
      .strictObject({
        ejercicioId: z.uuid(),
        series: entre(LIMITES.series),
        repsMin: entre(LIMITES.repeticiones),
        repsMax: entre(LIMITES.repeticiones),
      })
      .refine(({ repsMin, repsMax }) => repsMin <= repsMax),
  )
  .max(EJERCICIOS_POR_DIA)
  .refine((ejercicios) => sinRepetir(ejercicios.map(({ ejercicioId }) => ejercicioId)));

const Dia = z.strictObject({
  diaSemana: entre([1, 7]),
  nombre: z.string().max(LARGO_NOMBRE_DIA),
  esDescanso: z.boolean(),
  ejercicios: EjerciciosDelDia,
});

export const Borradores = z
  .array(z.strictObject({ antes: Dia, ahora: Dia }).refine(({ antes, ahora }) => antes.diaSemana === ahora.diaSemana))
  .min(1)
  .refine((borradores) => sinRepetir(borradores.map(({ ahora }) => ahora.diaSemana)));

export const Id = z.uuid();

export const DatosDeEjercicio = z.strictObject({
  nombre: z.string().transform(limpiar).pipe(z.string().min(1).max(LARGO_NOMBRE)),
  grupo: z.enum(LISTA_GRUPOS),
  usaPeso: z.boolean(),
  saltoKg: z.literal(SALTOS_KG),
  nota: z.string().trim().max(LARGO_NOTA),
});

const Instante = z.iso.datetime(); // en UTC

const Serie = z.strictObject({
  id: z.uuid(),
  pesoKg: z.number().min(LIMITES_SERIE.pesoKg[0]).max(LIMITES_SERIE.pesoKg[1]).nullable(),
  repeticiones: entre(LIMITES_SERIE.repeticiones),
  rir: entre(LIMITES_SERIE.rir).nullable(),
  confirmadaEn: Instante,
});

const Cambio = z.discriminatedUnion("tipo", [
  z.strictObject({ tipo: z.literal("serie"), ejercicioId: z.uuid(), serie: Serie }),
  z.strictObject({ tipo: z.literal("quitar"), serieId: z.uuid() }),
  z.strictObject({ tipo: z.literal("terminar"), terminadoEn: Instante.nullable() }),
]);

export const CambioDelDia = z
  .strictObject({
    usuarioId: z.string(),
    fecha: z.iso.date(),
    cubreFecha: z.iso.date(),
    nombre: z.string().min(1).max(LARGO_NOMBRE_DIA),
    iniciadoEn: Instante.nullable(),
    ejercicios: EjerciciosDelDia,
    cambio: Cambio,
  })
  .refine(({ fecha }) => fecha <= diaEnBogota(new Date()))
  // Una falta se recupera en la misma semana
  .refine(({ fecha, cubreFecha }) => cubreFecha <= fecha && lunesDe(cubreFecha) === lunesDe(fecha))
  .refine(({ ejercicios, cambio }) => {
    return cambio.tipo !== "serie" || ejercicios.some(({ ejercicioId }) => ejercicioId === cambio.ejercicioId);
  });

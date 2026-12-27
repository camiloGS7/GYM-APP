import { z } from "zod";
import { LARGO_NOMBRE, LARGO_NOTA, limpiar, LISTA_GRUPOS, SALTOS_KG } from "../lib/ejercicios";
import { EJERCICIOS_POR_DIA, LARGO_NOMBRE_DIA, LIMITES } from "../lib/rutina";

// Qué forma tiene lo que se puede guardar. Cualquiera puede llamar a las acciones del servidor con
// datos inventados, sin pasar por las pantallas: lo que no cumpla esto no llega a la base.

const entre = ([minimo, maximo]: readonly [number, number]) => z.int().min(minimo).max(maximo);
const sinRepetir = <T>(lista: T[]) => new Set(lista).size === lista.length;

const Dia = z.strictObject({
  diaSemana: entre([1, 7]),
  nombre: z.string().max(LARGO_NOMBRE_DIA),
  esDescanso: z.boolean(),
  ejercicios: z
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
    .refine((ejercicios) => sinRepetir(ejercicios.map(({ ejercicioId }) => ejercicioId))),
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

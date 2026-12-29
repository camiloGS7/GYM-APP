import { z } from "zod";
import { LARGO_ENVASE, LIMITES_AGUA, MAXIMO_ENVASES } from "../lib/agua";
import { LIMITES_CADA } from "../lib/avisos";
import { LARGO_NOMBRE, LARGO_NOTA, limpiar, LISTA_GRUPOS, SALTOS_KG } from "../lib/ejercicios";
import { LIMITES_SERIE } from "../lib/entrenamiento";
import { diaEnBogota, lunesDe } from "../lib/fechas";
import { LARGO_DETALLE, LISTA_MOTIVOS } from "../lib/historial";
import { MEDIDAS, type Medida } from "../lib/medidas";
import { EJERCICIOS_POR_DIA, LARGO_NOMBRE_DIA, LIMITES } from "../lib/rutina";

// Qué forma tiene lo que se puede guardar. Cualquiera puede llamar a las acciones del servidor con
// datos inventados, sin pasar por las pantallas: lo que no cumpla esto no llega a la base.

const entre = ([minimo, maximo]: readonly [number, number]) => z.int().min(minimo).max(maximo);
const sinRepetir = <T>(lista: T[]) => new Set(lista).size === lista.length;

const EjercicioDelDia = z.strictObject({
  ejercicioId: z.uuid(),
  series: entre(LIMITES.series),
  repsMin: entre(LIMITES.repeticiones),
  repsMax: entre(LIMITES.repeticiones),
});
const repsEnOrden = ({ repsMin, repsMax }: z.infer<typeof EjercicioDelDia>) => repsMin <= repsMax;
const sinRepetirEjercicio = (ejercicios: { ejercicioId: string }[]) => {
  return sinRepetir(ejercicios.map(({ ejercicioId }) => ejercicioId));
};

const Dia = z.strictObject({
  diaSemana: entre([1, 7]),
  nombre: z.string().max(LARGO_NOMBRE_DIA),
  esDescanso: z.boolean(),
  ejercicios: z.array(EjercicioDelDia.refine(repsEnOrden)).max(EJERCICIOS_POR_DIA).refine(sinRepetirEjercicio),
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

const DatosDeSerie = z.strictObject({
  pesoKg: z.number().min(LIMITES_SERIE.pesoKg[0]).max(LIMITES_SERIE.pesoKg[1]).nullable(),
  repeticiones: entre(LIMITES_SERIE.repeticiones),
  rir: entre(LIMITES_SERIE.rir).nullable(),
});
const Serie = DatosDeSerie.extend({ id: z.uuid(), confirmadaEn: Instante });

const textoOpcional = (largo: number) => {
  return z
    .string()
    .trim()
    .max(largo)
    .transform((texto) => texto || null)
    .nullable();
};
const Nota = textoOpcional(LARGO_NOTA);

// Los dos últimos no los envía una app abierta desde antes de que se pudiera cambiar un ejercicio.
const EjercicioDelEntrenamiento = EjercicioDelDia.extend({
  sustituyeAId: z.uuid().nullable().default(null),
  nota: Nota.default(null),
})
  .refine(repsEnOrden)
  .refine(({ ejercicioId, sustituyeAId }) => sustituyeAId !== ejercicioId);

const Cambio = z.discriminatedUnion("tipo", [
  z.strictObject({ tipo: z.literal("serie"), ejercicioId: z.uuid(), serie: Serie }),
  z.strictObject({ tipo: z.literal("quitar"), serieId: z.uuid() }),
  z.strictObject({ tipo: z.literal("plan") }), // los ejercicios que vienen en el envío
  z.strictObject({
    tipo: z.literal("nota"),
    ejercicioId: z.uuid(),
    siempre: Nota.optional(),
    hoy: Nota.optional(),
  }),
  z.strictObject({ tipo: z.literal("terminar"), terminadoEn: Instante.nullable() }),
]);

const hastaHoy = (fecha: string) => fecha <= diaEnBogota(new Date());

export type CambioDelDia = z.infer<typeof CambioDelDia>;
export const CambioDelDia = z
  .strictObject({
    usuarioId: z.string(),
    fecha: z.iso.date(),
    cubreFecha: z.iso.date(),
    nombre: z.string().min(1).max(LARGO_NOMBRE_DIA),
    iniciadoEn: Instante.nullable(),
    // Caben más que en la rutina: si cambias uno a medias, quedan los dos.
    ejercicios: z.array(EjercicioDelEntrenamiento).max(2 * EJERCICIOS_POR_DIA).refine(sinRepetirEjercicio),
    cambio: Cambio,
  })
  .refine(({ fecha }) => hastaHoy(fecha))
  // Una falta se recupera en la misma semana
  .refine(({ fecha, cubreFecha }) => cubreFecha <= fecha && lunesDe(cubreFecha) === lunesDe(fecha))
  .refine(({ ejercicios, cambio }) => {
    return !("ejercicioId" in cambio) || ejercicios.some(({ ejercicioId }) => ejercicioId === cambio.ejercicioId);
  });

export type CambioDeAgua = z.infer<typeof CambioDeAgua>;
export const CambioDeAgua = z
  .strictObject({
    usuarioId: z.string(),
    fecha: z.iso.date(),
    agua: z.discriminatedUnion("tipo", [
      z.strictObject({
        tipo: z.literal("tomar"),
        toma: z.strictObject({ id: z.uuid(), ml: entre(LIMITES_AGUA.envase), tomadaEn: Instante }),
      }),
      z.strictObject({ tipo: z.literal("deshacer"), tomaId: z.uuid() }),
    ]),
  })
  .refine(({ fecha }) => hastaHoy(fecha));

export const DatosDeAgua = z.strictObject({
  metaEntreno: entre(LIMITES_AGUA.meta),
  metaDescanso: entre(LIMITES_AGUA.meta),
  envases: z
    .array(
      z.strictObject({
        nombre: z.string().transform(limpiar).pipe(z.string().min(1).max(LARGO_ENVASE)),
        ml: entre(LIMITES_AGUA.envase),
      }),
    )
    .min(1)
    .max(MAXIMO_ENVASES),
});

const Hora = z.iso.time({ precision: -1 }); // "07:00", sin segundos

export const DatosDeAvisos = z
  .strictObject({
    entreno: z.boolean(),
    entrenoHora: Hora,
    agua: z.boolean(),
    aguaDesde: Hora,
    aguaHasta: Hora,
    aguaCada: entre(LIMITES_CADA),
  })
  .refine(({ aguaDesde, aguaHasta }) => aguaDesde <= aguaHasta);

// El servidor le escribe a la dirección que le den, así que solo valen las de Safari, Chrome, Firefox y Edge. Si
// aceptara cualquiera, serviría para hacerlo llamar a donde no debe.
const SERVICIOS = /(^|\.)(push\.apple|fcm\.googleapis|jmt17\.google|push\.services\.mozilla|notify\.windows)\.com$/;
const Endpoint = z.url({ protocol: /^https$/, hostname: SERVICIOS }).max(2_000);

const clave = (bytes: number) => {
  return z.base64url().refine((texto) => Buffer.from(texto, "base64url").length === bytes);
};

export const DatosDeSuscripcion = z.strictObject({
  endpoint: Endpoint,
  p256dh: clave(65),
  auth: clave(16),
  origen: z.string().refine((valor) => /^https?:/.test(valor) && URL.parse(valor)?.origin === valor),
});

export const EndpointActual = z.strictObject({ endpoint: Endpoint.nullable() }); // null: el navegador no tiene

export const Fecha = z.iso.date();

// Un día que hiciste y no anotaste. El servidor revisa si de verdad es una falta.
export type DiaPasado = z.infer<typeof DiaPasado>;
export const DiaPasado = z.strictObject({
  id: z.uuid(),
  fecha: Fecha,
  cubreFecha: Fecha,
  ejercicios: z
    .array(z.strictObject({ ejercicioId: z.uuid(), series: z.array(DatosDeSerie).min(1).max(LIMITES.series[1]) }))
    .min(1)
    .max(EJERCICIOS_POR_DIA)
    .refine(sinRepetirEjercicio),
});

const medida = (cual: Medida) => {
  const [minimo, maximo] = MEDIDAS[cual].limites;
  return z.number().min(minimo).max(maximo).nullable();
};

// Lo que mediste un día. Con todo vacío, se borra ese registro.
export type MedidasGuardadas = z.infer<typeof MedidasGuardadas>;
export const MedidasGuardadas = z.strictObject({
  fecha: Fecha.refine(hastaHoy),
  pesoKg: medida("pesoKg"),
  cinturaCm: medida("cinturaCm"),
  pechoCm: medida("pechoCm"),
  brazoCm: medida("brazoCm"),
  musloCm: medida("musloCm"),
});

export type MotivoGuardado = z.infer<typeof MotivoGuardado>;
export const MotivoGuardado = z.strictObject({
  fecha: Fecha.refine(hastaHoy),
  motivo: z.enum(LISTA_MOTIVOS).nullable(), // null: lo borras
  detalle: textoOpcional(LARGO_DETALLE),
});

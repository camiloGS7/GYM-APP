// Datos de ejemplo, para ver la app antes de tener los tuyos.
//   pnpm ejemplos          los crea; si ya estaban, los rehace con las fechas de hoy
//   pnpm ejemplos:borrar   los borra y deja intacto todo lo tuyo
//
// Trabajan en la base de desarrollo. Con --produccion van a la real, y antes guardan una copia.
//
// Si hay varias cuentas, agrega el correo de la que quieras: pnpm ejemplos correo@ejemplo.com
//
// Todo lo que se crea aquí lleva esEjemplo = true. Son unas cinco semanas que terminan ayer, con
// una falta perdida, una recuperada, un ejercicio sustituido y, si hay cómo, una por recuperar. Y cada
// lunes, tu peso.
import { produccion } from "./base.ts";
import { randomUUID } from "node:crypto";
import { and, or } from "@prisma/orm-postgres/orm-client";
import { diaDeLaSemana, diaEnBogota, lunesDe, sumarDias, type Fecha } from "../src/lib/fechas.ts";
import { conexiones, db } from "../src/prisma/db.ts";
import { copiar } from "./copia.ts";

type Tablas = typeof db.orm.public;

const SEMANA = ["Pierna", "Superior", "Descanso", "Pierna", "Superior", "Brazo", "Descanso"];

type Ejemplo = {
  nombre: string;
  grupo: "pecho" | "espalda" | "hombro" | "biceps" | "triceps" | "cuadriceps" | "femoral" | "pantorrilla";
  dia: string | null; // null: no está en la rutina, solo se usó como sustituto
  reps: [minimo: number, maximo: number];
  hechas: number[]; // repeticiones de cada serie
  pesoKg?: number; // el de esta semana; cada semana anterior, un salto menos
  saltoKg?: number;
  usaPeso?: boolean;
  nunca?: boolean; // está en la rutina, pero no lo has hecho
  nota?: string;
};

const EJERCICIOS: Ejemplo[] = [
  { nombre: "Prensa", grupo: "cuadriceps", dia: "Pierna", reps: [8, 12], hechas: [12, 12, 12], pesoKg: 100, nota: "Asiento en 4, pies altos" },
  { nombre: "Peso muerto rumano", grupo: "femoral", dia: "Pierna", reps: [8, 10], hechas: [8, 8, 8], nunca: true },
  { nombre: "Extensión de cuádriceps", grupo: "cuadriceps", dia: "Pierna", reps: [10, 15], hechas: [14, 14, 13], pesoKg: 45, nota: "Respaldo en 3" },
  { nombre: "Curl femoral", grupo: "femoral", dia: "Pierna", reps: [10, 12], hechas: [12, 11, 11], pesoKg: 35 },
  { nombre: "Elevación de talones", grupo: "pantorrilla", dia: "Pierna", reps: [12, 15], hechas: [15, 15, 14, 14], pesoKg: 50, nota: "Pausa de un segundo arriba" },
  { nombre: "Press de banca", grupo: "pecho", dia: "Superior", reps: [6, 10], hechas: [10, 9, 8, 8], pesoKg: 60, nota: "Banco plano, agarre a un palmo del centro" },
  { nombre: "Dominadas", grupo: "espalda", dia: "Superior", reps: [6, 10], hechas: [8, 7, 6], usaPeso: false },
  { nombre: "Press militar", grupo: "hombro", dia: "Superior", reps: [8, 10], hechas: [10, 9, 8], pesoKg: 35 },
  { nombre: "Remo con barra", grupo: "espalda", dia: "Superior", reps: [8, 10], hechas: [10, 10, 9, 9], pesoKg: 55 },
  { nombre: "Elevaciones laterales", grupo: "hombro", dia: "Superior", reps: [12, 15], hechas: [15, 15, 14], pesoKg: 8, saltoKg: 1 },
  { nombre: "Curl con barra", grupo: "biceps", dia: "Brazo", reps: [8, 12], hechas: [12, 11, 10, 10], pesoKg: 25 },
  { nombre: "Press francés", grupo: "triceps", dia: "Brazo", reps: [8, 12], hechas: [12, 11, 10, 10], pesoKg: 22.5 },
  { nombre: "Curl martillo", grupo: "biceps", dia: "Brazo", reps: [10, 12], hechas: [12, 12, 11], pesoKg: 12, saltoKg: 1 },
  { nombre: "Extensión en polea", grupo: "triceps", dia: "Brazo", reps: [12, 15], hechas: [15, 14, 13], pesoKg: 25 },
  { nombre: "Sentadilla hack", grupo: "cuadriceps", dia: null, reps: [8, 12], hechas: [10, 10, 9], pesoKg: 60, nota: "Pies al centro" },
];

// Uno por lunes. Los contornos cambian más despacio: se miden el primero y el último.
const MEDICIONES = [
  { pesoKg: "72.4", cinturaCm: "83", pechoCm: "98", brazoCm: "34.5", musloCm: "55" },
  { pesoKg: "72.9" },
  { pesoKg: "73.1" },
  { pesoKg: "73.6" },
  { pesoKg: "73.8", cinturaCm: "82", pechoCm: "99.5", brazoCm: "35", musloCm: "56" },
];

const nombreDe = (fecha: Fecha) => SEMANA[diaDeLaSemana(fecha) - 1];

async function borrar(t: Tablas, usuarioId: string) {
  // Lo que cuelga de cada fila (días, ejercicios del día, series) se borra con ella.
  const deEjemplo = { usuarioId, esEjemplo: true };
  const entrenamientos = await t.Entrenamiento.where(deEjemplo).deleteAndCount();
  await t.Rutina.where(deEjemplo).deleteAll();
  await t.MotivoFalta.where(deEjemplo).deleteAll();
  await t.Medicion.where(deEjemplo).deleteAll();

  // Lo que queda es tuyo. Si usa un ejercicio de ejemplo, ese ejercicio pasa a ser tuyo.
  const conservados = await t.Ejercicio.where((ejercicio) =>
    and(
      ejercicio.usuarioId.eq(usuarioId),
      ejercicio.esEjemplo.eq(true),
      or(ejercicio.enRutinas.some(), ejercicio.realizados.some(), ejercicio.sustituidos.some()),
    ),
  ).updateAndCount({ esEjemplo: false });

  const ejercicios = await t.Ejercicio.where(deEjemplo).deleteAndCount();
  return { entrenamientos, ejercicios, conservados };
}

async function hayDatosTuyos(t: Tablas, usuarioId: string) {
  const tuyo = { usuarioId, esEjemplo: false };
  return Boolean(
    (await t.Ejercicio.where(tuyo).first()) ??
      (await t.Rutina.where(tuyo).first()) ??
      (await t.Entrenamiento.where(tuyo).first()) ??
      (await t.MotivoFalta.where(tuyo).first()) ??
      (await t.Medicion.where(tuyo).first()),
  );
}

async function crear(t: Tablas, usuarioId: string, hoy: Fecha) {
  const lunes = lunesDe(hoy);
  const inicio = sumarDias(lunes, -28);

  // El catálogo
  const ejercicios = EJERCICIOS.map((ejemplo) => ({ ...ejemplo, id: randomUUID() }));
  await t.Ejercicio.createAndCount(
    ejercicios.map(({ id, nombre, grupo, usaPeso = true, saltoKg = 2.5, nota = null }) => {
      return { id, usuarioId, nombre, grupo, usaPeso, saltoKg: String(saltoKg), nota, esEjemplo: true };
    }),
  );
  const delDia = (nombre: string) => ejercicios.filter(({ dia }) => dia === nombre);

  // Lo planeado
  const { id: rutinaId } = await t.Rutina.create({ usuarioId, vigenteDesde: inicio, esEjemplo: true });
  const dias = SEMANA.map((nombre, i) => {
    return { id: randomUUID(), rutinaId, diaSemana: i + 1, nombre, esDescanso: nombre === "Descanso" };
  });
  await t.DiaRutina.createAndCount(dias);
  await t.EjercicioRutina.createAndCount(
    dias.flatMap((dia) =>
      delDia(dia.nombre).map(({ id, hechas, reps: [repsMin, repsMax] }, i) => {
        return { diaRutinaId: dia.id, ejercicioId: id, orden: i + 1, series: hechas.length, repsMin, repsMax };
      }),
    ),
  );

  // Lo que pasó, desde que empezó la rutina hasta ayer
  const tocaba: Fecha[] = [];
  for (let dia = inicio; dia < hoy; dia = sumarDias(dia, 1)) {
    if (nombreDe(dia) !== "Descanso") tocaba.push(dia);
  }
  const perdido = sumarDias(inicio, 8); // martes de la segunda semana
  const recuperado = sumarDias(inicio, 17); // jueves de la tercera, que se hizo el domingo
  const pendiente = tocaba.filter((dia) => dia >= lunes).at(-2); // el penúltimo de esta semana
  await t.MotivoFalta.create({ usuarioId, fecha: perdido, motivo: "viaje", esEjemplo: true });

  const cumplidos = tocaba.filter((dia) => dia !== perdido && dia !== pendiente);
  const ultimaPierna = cumplidos.findLast((dia) => nombreDe(dia) === "Pierna");
  const sustituto = ejercicios.find(({ dia }) => dia === null)!;

  const entrenamientos = [];
  const hechos = [];
  const series = [];
  for (const cubreFecha of cumplidos) {
    const fecha = cubreFecha === recuperado ? sumarDias(inicio, 20) : cubreFecha;
    const semanas = (Date.parse(lunes) - Date.parse(lunesDe(fecha))) / (7 * 86_400_000);
    const entrenamientoId = randomUUID();
    const iniciadoEn = new Date(`${fecha}T18:30:00-05:00`); // 6:30 p. m. en Bogotá
    const reloj = new Date(iniciadoEn);

    const planeados = delDia(nombreDe(cubreFecha)).filter(({ nunca }) => !nunca);
    for (const [i, planeado] of planeados.entries()) {
      const cambio = cubreFecha === ultimaPierna && planeado.nombre === "Prensa";
      const { id: ejercicioId, hechas, pesoKg, saltoKg = 2.5 } = cambio ? sustituto : planeado;
      const id = randomUUID();
      hechos.push({
        id,
        entrenamientoId,
        ejercicioId,
        sustituyeAId: cambio ? planeado.id : null,
        orden: i + 1,
        seriesObjetivo: planeado.hechas.length,
        repsMin: planeado.reps[0],
        repsMax: planeado.reps[1],
        nota: cambio ? "La prensa estaba ocupada" : null,
      });

      for (const [j, repeticiones] of hechas.entries()) {
        reloj.setMinutes(reloj.getMinutes() + 3);
        series.push({
          id: randomUUID(),
          ejercicioEntrenamientoId: id,
          numero: j + 1,
          pesoKg: pesoKg === undefined ? null : String(pesoKg - saltoKg * semanas),
          repeticiones,
          rir: j === 0 ? 2 : 1,
          confirmadaEn: new Date(reloj),
        });
      }
    }

    entrenamientos.push({
      id: entrenamientoId,
      usuarioId,
      fecha,
      cubreFecha,
      nombre: nombreDe(cubreFecha),
      iniciadoEn,
      terminadoEn: reloj,
      esEjemplo: true,
    });
  }

  await t.Entrenamiento.createAndCount(entrenamientos);
  await t.EjercicioEntrenamiento.createAndCount(hechos);
  await t.Serie.createAndCount(series);
  await t.Medicion.createAndCount(
    MEDICIONES.map((medidas, i) => ({ usuarioId, fecha: sumarDias(inicio, 7 * i), ...medidas, esEjemplo: true })),
  );
  return `${ejercicios.length} ejercicios, 1 rutina, ${entrenamientos.length} entrenamientos y ${series.length} series`;
}

// De quién son los ejemplos. Con una sola cuenta no hace falta decirlo.
async function elegirCuenta(correo?: string) {
  const { rows } = await conexiones.query<{ id: string; email: string }>(`select id, email from auth."user"`);
  if (rows.length === 0) throw new Error("Aún no hay cuentas. Crea la tuya con «pnpm usuario».");
  if (!correo && rows.length > 1) throw new Error("Hay varias cuentas: agrega al final el correo de la que quieras.");
  const cuenta = correo ? rows.find(({ email }) => email === correo.toLowerCase()) : rows[0];
  if (!cuenta) throw new Error(`No hay ninguna cuenta con el correo ${correo}.`);
  return cuenta.id;
}

const [orden, correo] = process.argv.slice(2);
try {
  if (produccion) await copiar();
  // En una transacción: o queda todo hecho, o no cambia nada.
  if (orden === "crear") {
    const usuarioId = await elegirCuenta(correo);
    const creado = await db.transaction(async (tx) => {
      await borrar(tx.orm.public, usuarioId);
      if (await hayDatosTuyos(tx.orm.public, usuarioId)) {
        throw new Error("Esa cuenta ya tiene datos propios y los ejemplos no se mezclan con ellos. No cambió nada.");
      }
      return crear(tx.orm.public, usuarioId, diaEnBogota(new Date()));
    });
    console.log(`Ejemplos creados: ${creado}.`);
  } else if (orden === "borrar") {
    const usuarioId = await elegirCuenta(correo);
    const { entrenamientos, ejercicios, conservados } = await db.transaction((tx) => borrar(tx.orm.public, usuarioId));
    console.log(`Ejemplos borrados: ${entrenamientos} entrenamientos y ${ejercicios} ejercicios.`);
    if (conservados > 0) console.log(`Se quedan ${conservados} ejercicios que ya usabas: ahora son tuyos.`);
  } else {
    throw new Error("Usa «pnpm ejemplos» o «pnpm ejemplos:borrar».");
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await conexiones.end();
}

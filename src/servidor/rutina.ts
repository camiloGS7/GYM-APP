import "server-only";
import { randomUUID } from "node:crypto";
import { diaEnBogota } from "@/lib/fechas";
import { comoSeGuarda, inicioDelCambio, mismoDia, SEMANA_VACIA, type Borrador, type Dia } from "@/lib/rutina";
import { db } from "@/prisma/db";

type Tablas = typeof db.orm.public;
type Transaccion = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Rutina = Awaited<ReturnType<typeof leerRutina>>;

// Así se llama en la base un descanso al que nunca le pusiste nombre.
const DESCANSO = "Descanso";

// La rutina que se edita: la última versión, aunque empiece mañana.
export async function leerRutina(t: Tablas, usuarioId: string) {
  const hoy = diaEnBogota(new Date());
  const ultima = await t.Rutina.where({ usuarioId })
    .select("id", "vigenteDesde", "esEjemplo")
    .include("dias", (dias) =>
      dias
        .select("diaSemana", "nombre", "esDescanso")
        .include("ejercicios", (ejercicios) =>
          ejercicios.select("ejercicioId", "series", "repsMin", "repsMax").orderBy((ejercicio) => ejercicio.orden.asc()),
        ),
    )
    .orderBy((rutina) => rutina.vigenteDesde.desc())
    .first();
  const entrenasteHoy = await t.Entrenamiento.where({ usuarioId, fecha: hoy })
    .select("id")
    .where((entrenamiento) => entrenamiento.ejercicios.some((ejercicio) => ejercicio.series.some()))
    .first();

  return {
    hoy,
    ultima,
    desde: inicioDelCambio(hoy, entrenasteHoy !== null, ultima?.vigenteDesde), // cuándo empezaría a valer un cambio
    semana: SEMANA_VACIA.map((vacio): Dia => {
      const dia = ultima?.dias.find(({ diaSemana }) => diaSemana === vacio.diaSemana);
      if (!dia) return vacio;
      return dia.esDescanso && dia.nombre === DESCANSO ? { ...dia, nombre: "" } : dia;
    }),
  };
}

// Crea una versión de la rutina con esta semana. La anterior no se toca, porque de ella salen las
// faltas y la racha de esos días; si esa también empezaba en esta fecha, la reemplaza.
async function escribirVersion(t: Tablas, usuarioId: string, { ultima, desde }: Rutina, semana: Dia[]) {
  if (ultima?.vigenteDesde === desde) await t.Rutina.where({ id: ultima.id }).deleteAll();
  const { id: rutinaId } = await t.Rutina.create({ usuarioId, vigenteDesde: desde });

  const dias = semana.map(({ ejercicios, nombre, ...dia }) => {
    return { ejercicios, fila: { ...dia, id: randomUUID(), rutinaId, nombre: nombre || DESCANSO } };
  });
  await t.DiaRutina.createAndCount(dias.map(({ fila }) => fila));

  const ejercicios = dias.flatMap((dia) => {
    return dia.ejercicios.map((ejercicio, i) => ({ ...ejercicio, diaRutinaId: dia.fila.id, orden: i + 1 }));
  });
  if (ejercicios.length > 0) await t.EjercicioRutina.createAndCount(ejercicios);
}

// Dos cambios a la vez (el teléfono y el computador, o dos toques seguidos) se harían encima de la
// misma versión y uno borraría al otro. Con esto el segundo espera a que termine el primero.
async function esperarTurno(tx: Transaccion, usuarioId: string) {
  await tx.orm.auth.Usuario.where({ id: usuarioId }).forNoKeyUpdate().first();
}

// Guarda todos esos días o ninguno. Responde "cambio" si alguno ya no está como lo veías al editarlo
// o si usa un ejercicio que no está en tu catálogo.
export async function guardarDias(usuarioId: string, borradores: Borrador[]): Promise<"guardado" | "cambio"> {
  return db.transaction(async (tx) => {
    await esperarTurno(tx, usuarioId);
    const t = tx.orm.public;
    const rutina = await leerRutina(t, usuarioId);
    if (borradores.some(({ antes }) => !mismoDia(antes, rutina.semana[antes.diaSemana - 1]))) return "cambio";

    const ids = new Set(borradores.flatMap(({ ahora }) => ahora.ejercicios.map(({ ejercicioId }) => ejercicioId)));
    if (ids.size > 0) {
      const tuyos = await t.Ejercicio.where({ usuarioId, archivadoEn: null })
        .where((ejercicio) => ejercicio.id.in([...ids]))
        .select("id")
        .all();
      if (tuyos.length < ids.size) return "cambio";
    }

    const semana = rutina.semana.map((dia) => {
      const borrador = borradores.find(({ ahora }) => ahora.diaSemana === dia.diaSemana);
      return borrador ? comoSeGuarda(borrador.ahora) : dia;
    });
    await escribirVersion(t, usuarioId, rutina, semana);
    return "guardado";
  });
}

// Lo saca de la rutina de aquí en adelante y lo esconde del catálogo. Lo que hiciste con él sigue ahí.
export async function archivarEjercicio(usuarioId: string, id: string) {
  await db.transaction(async (tx) => {
    await esperarTurno(tx, usuarioId);
    const t = tx.orm.public;
    const rutina = await leerRutina(t, usuarioId);
    const semana = rutina.semana.map((dia) => {
      return { ...dia, ejercicios: dia.ejercicios.filter(({ ejercicioId }) => ejercicioId !== id) };
    });
    if (semana.some((dia, i) => !mismoDia(dia, rutina.semana[i]))) await escribirVersion(t, usuarioId, rutina, semana);
    await t.Ejercicio.where({ id, usuarioId, archivadoEn: null }).updateAndCount({ archivadoEn: new Date() });
  });
}

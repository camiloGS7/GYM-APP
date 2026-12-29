// Copias de seguridad. Neon solo permite volver 6 horas atrás; estas quedan en tu PC, en copias/.
//   pnpm copia                                  guarda una copia de la base real
//   pnpm copia:restaurar copias/<archivo>.json  deja la base de desarrollo como estaba en esa copia
//
// Para restaurar la base real se agrega --produccion: pide confirmarlo y antes guarda otra copia.
//
// Una copia lleva las cuentas y todas las tablas de la app, no las sesiones abiertas ni lo que cuelga de ellas,
// como los dispositivos que reciben avisos. Tiene correos y huellas de contraseñas: no la compartas. Git la
// ignora.
import { produccion } from "./base.ts";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { escapeIdentifier, type PoolClient } from "pg";
import { z } from "zod";
import { conexiones } from "../src/prisma/db.ts";

const COPIA = z.object({
  hecha: z.iso.datetime(),
  tablas: z.record(z.string(), z.array(z.record(z.string(), z.unknown()))),
});
type Tablas = z.infer<typeof COPIA>["tablas"];

const enBogota = (fecha: Date, formato: Intl.DateTimeFormatOptions, idioma = "es-CO") =>
  fecha.toLocaleString(idioma, { timeZone: "America/Bogota", ...formato });

// O sale todo bien, o la base queda como estaba.
async function enTransaccion<T>(modo: string, trabajo: (conexion: PoolClient) => Promise<T>) {
  const conexion = await conexiones.connect();
  try {
    await conexion.query(`begin ${modo}`);
    await conexion.query("set local search_path = ''"); // para que cada tabla salga con su esquema
    const resultado = await trabajo(conexion);
    await conexion.query("commit");
    return resultado;
  } catch (error) {
    await conexion.query("rollback").catch(() => {});
    throw error;
  } finally {
    conexion.release();
  }
}

// Las cuentas y todas las tablas de la app, cada una después de las que señala. En ese orden se pueden
// insertar; en el contrario, vaciar. Los nombres vienen de PostgreSQL, ya con comillas si hacen falta.
async function tablasEnOrden(conexion: PoolClient) {
  const { rows } = await conexion.query<{ nombre: string; madres: string[] }>(`
    select t.oid::regclass::text as nombre,
      array(
        select confrelid::regclass::text from pg_constraint
        where conrelid = t.oid and contype = 'f' and confrelid <> conrelid
      ) as madres
    from pg_class t
    where t.relkind = 'r'
      and (t.relnamespace = 'public'::regnamespace or t.oid in (to_regclass('auth.user'), to_regclass('auth.account')))
      and not exists (
        select from pg_constraint where conrelid = t.oid and confrelid = to_regclass('auth.session')
      )
    order by 1`);
  const orden: string[] = [];
  const agregar = (nombre: string) => {
    if (orden.includes(nombre)) return;
    rows.find((tabla) => tabla.nombre === nombre)?.madres.forEach(agregar);
    orden.push(nombre);
  };
  for (const { nombre } of rows) agregar(nombre);
  return orden;
}

export async function copiar() {
  // Todo sale de la misma foto: lo que alguien guarde mientras tanto no queda a medias en la copia.
  const tablas = await enTransaccion("isolation level repeatable read read only", async (conexion) => {
    const leidas: Tablas = {};
    for (const tabla of await tablasEnOrden(conexion)) {
      const { rows } = await conexion.query(`select coalesce(json_agg(t), '[]') as filas from ${tabla} t`);
      leidas[tabla] = rows[0].filas;
    }
    return leidas;
  });
  if (Object.keys(tablas).length === 0) return console.log("La base no tiene tablas: no hay nada que copiar.");

  const hecha = new Date();
  // Como 2026-12-27-190527: ordenadas por nombre, quedan ordenadas por fecha.
  const nombre = enBogota(hecha, {}, "sv-SE").replace(" ", "-").replaceAll(":", "");
  const archivo = `copias/${nombre}.json`;
  mkdirSync("copias", { recursive: true });
  writeFileSync(archivo, JSON.stringify({ hecha, tablas }, null, 1), { flag: "wx" }); // nunca pisa otra
  const filas = Object.entries(tablas).map(([tabla, { length }]) => `${tabla.replace(/^public\./, "")} ${length}`);
  console.log(`Copia guardada en ${archivo}: ${filas.join(", ")}.`);
}

async function confirmar(pregunta: string) {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  const respuesta = await terminal.question(pregunta);
  terminal.close();
  if (respuesta.trim().toLowerCase() !== "restaurar") throw new Error("Cancelado. No cambió nada.");
}

async function restaurar(archivo: string) {
  const { hecha, tablas } = COPIA.parse(JSON.parse(readFileSync(archivo, "utf8")));
  const cuando = enBogota(new Date(hecha), { dateStyle: "long", timeStyle: "short" }); // termina en «p. m.»
  if (produccion) {
    await confirmar(`Todo lo que hay en la base real se cambia por la copia del ${cuando}\nEscribe «restaurar» para seguir: `);
    await copiar();
  }

  await enTransaccion("", async (conexion) => {
    const orden = await tablasEnOrden(conexion);
    const faltan = Object.keys(tablas).filter((tabla) => !orden.includes(tabla));
    if (faltan.length > 0) throw new Error(`A esta base le faltan tablas (${faltan.join(", ")}). Corre antes «pnpm db:migrar».`);
    for (const tabla of orden.toReversed()) await conexion.query(`delete from ${tabla}`);
    for (const tabla of orden) {
      const filas = tablas[tabla] ?? [];
      if (filas.length === 0) continue;
      // Con las columnas escritas, una que la base ya no tenga da un error en vez de perderse en silencio.
      const columnas = Object.keys(filas[0]).map(escapeIdentifier).join(", ");
      await conexion.query(
        `insert into ${tabla} (${columnas}) select ${columnas} from json_populate_recordset(null::${tabla}, $1)`,
        [JSON.stringify(filas)],
      );
    }
  });
  console.log(`Listo: la base quedó como estaba el ${cuando} Hay que entrar otra vez en cada dispositivo.`);
}

// Solo cuando se llama a este archivo. Los demás comandos usan copiar().
if (import.meta.main) {
  const [orden, archivo] = process.argv.slice(2);
  try {
    if (orden === "crear") await copiar();
    else if (orden === "restaurar" && archivo) await restaurar(archivo);
    else throw new Error("Usa «pnpm copia» o «pnpm copia:restaurar copias/<archivo>.json».");
  } catch (error) {
    console.error(error instanceof z.ZodError ? "Ese archivo no es una copia." : error instanceof Error ? error.message : error);
    process.exitCode = 1;
  } finally {
    await conexiones.end();
  }
}

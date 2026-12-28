// Pone al día las tablas de una base.
//   pnpm db:migrar                 la de desarrollo
//   pnpm db:migrar --produccion    la real; antes guarda una copia
//
// Primero van las de las cuentas, que maneja Better Auth, porque las de la app señalan una de ellas.
// Después, las de la app, con las migraciones de Prisma.
import { produccion } from "./base.ts";
import { spawnSync } from "node:child_process";
import { getMigrations } from "better-auth/db/migration";

// Las migraciones entran por la dirección directa. Va antes de importar la conexión.
process.env.DATABASE_URL = process.env.DATABASE_URL_UNPOOLED;
const { conexiones } = await import("../src/prisma/db.ts");
const { copiar } = await import("./copia.ts");
const { opciones } = await import("../src/servidor/auth.ts");

// Crea las tablas de Better Auth en el esquema "auth", o les agrega lo que pida una versión nueva.
// Nunca borra nada.
async function tablasDeAcceso() {
  const { toBeCreated, toBeAdded, toBeAddedIndexes, runMigrations } = await getMigrations(opciones);
  const cambios = [...toBeCreated, ...toBeAdded, ...toBeAddedIndexes].map(({ table }) => table);
  await runMigrations();
  console.log(cambios.length ? `Tablas de acceso al día. Cambiaron: ${cambios.join(", ")}.` : "Tablas de acceso al día.");
}

try {
  if (produccion) await copiar();
  await tablasDeAcceso();
  // prisma.config.ts lee la dirección de estas mismas variables.
  process.exitCode = spawnSync("prisma db migrate", { stdio: "inherit", shell: true }).status ?? 1;
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await conexiones.end();
}

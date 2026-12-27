// Crea las tablas de Better Auth en el esquema "auth", o les agrega lo que pida una versión nueva.
// Lo llama "pnpm db:migrar" antes de las migraciones de Prisma, porque las tablas de la app señalan
// la de las cuentas. Nunca borra nada.
import { getMigrations } from "better-auth/db/migration";

// Como las migraciones de Prisma, entra por la dirección directa. Va antes de importar la conexión.
process.env.DATABASE_URL = process.env.DATABASE_URL_UNPOOLED;
const { conexiones } = await import("../src/prisma/db.ts");
const { opciones } = await import("../src/servidor/auth.ts");

try {
  const { toBeCreated, toBeAdded, toBeAddedIndexes, runMigrations } = await getMigrations(opciones);
  const cambios = [...toBeCreated, ...toBeAdded, ...toBeAddedIndexes].map(({ table }) => table);
  await runMigrations();
  console.log(cambios.length ? `Tablas de acceso al día. Cambiaron: ${cambios.join(", ")}.` : "Tablas de acceso al día.");
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await conexiones.end();
}

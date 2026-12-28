// Con qué base trabaja un comando: la de desarrollo o, con --produccion, la real.
//   pnpm ejemplos                 usa .env.local
//   pnpm ejemplos --produccion    usa .env.produccion
//
// Cada comando lo importa antes que lo demás, porque la conexión lee la dirección al cargarse.
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";

const BANDERA = "--produccion";
const RAMA_REAL = "production"; // su nombre en Neon

export const produccion = process.argv.includes(BANDERA);
process.argv = process.argv.filter((palabra) => palabra !== BANDERA);

function salir(mensaje: string): never {
  console.error(mensaje);
  process.exit(1);
}

const COMO_CREARLO = "Para crearlo:\n  neon env pull --branch production --file .env.produccion";

if (produccion) {
  if (!existsSync(".env.produccion")) salir(`Falta .env.produccion, con la dirección de la base real. ${COMO_CREARLO}`);
  // Este archivo manda sobre lo que ya hubiera en la terminal.
  Object.assign(process.env, parseEnv(readFileSync(".env.produccion", "utf8")));
}
// Pone lo que falte, sin cambiar lo que ya está.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

// Cada archivo trae el nombre de su rama. Si no es la que se pidió, es mejor parar que equivocarse de base.
const rama = process.env.NEON_BRANCH;
if (rama && produccion && rama !== RAMA_REAL) {
  salir(`.env.produccion no apunta a la base real, sino a la rama «${rama}». ${COMO_CREARLO}`);
}
if (rama === RAMA_REAL && !produccion) {
  salir(
    ".env.local apunta a la base real. Vuelve a la de desarrollo con «neon checkout desarrollo».\n" +
      `Si de verdad quieres usar la real, agrega ${BANDERA} al comando.`,
  );
}

console.log(produccion ? "Base real." : "Base de desarrollo.");

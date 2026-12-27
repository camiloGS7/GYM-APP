// Crea tu usuario. Si ya existe, lo reemplaza: así cambias el correo o una contraseña olvidada.
//   pnpm usuario
//
// Es la única forma de tener cuenta, porque la app no tiene registro. La contraseña la escribes tú
// aquí y no se ve; en la base queda solo su huella, de la que no se puede volver atrás.
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { betterAuth } from "better-auth";
import { z } from "zod";
import { conexiones } from "../src/prisma/db.ts";
import { CONTRASENA_MINIMA, opciones, secreto } from "../src/servidor/auth.ts";

let oculto = false; // mientras escribes la contraseña
const pantalla = new Writable({
  write(texto, _codificacion, listo) {
    if (!oculto) process.stdout.write(texto);
    listo();
  },
});
const terminal = createInterface({ input: process.stdin, output: pantalla, terminal: true });
terminal.on("SIGINT", () => {
  console.log("\nCancelado. No cambió nada.");
  process.exit(1);
});

// Repite la pregunta hasta que la respuesta sirva.
async function preguntar(pregunta: string, regla: z.ZodType<string>, { secreta = false } = {}) {
  for (;;) {
    if (secreta) process.stdout.write(pregunta);
    oculto = secreta;
    const respuesta = await terminal.question(secreta ? "" : pregunta);
    oculto = false;
    if (secreta) console.log();
    const { success, error } = regla.safeParse(respuesta);
    if (success) return respuesta;
    console.log(`  ${error.issues[0].message}`);
  }
}

async function crearUsuario() {
  // La misma configuración de la app, pero con el registro abierto solo mientras corre este comando.
  const { api, $context } = betterAuth({
    ...opciones,
    secret: secreto(),
    emailAndPassword: { ...opciones.emailAndPassword, disableSignUp: false, autoSignIn: false },
  });
  await $context; // si la configuración está mal, falla aquí y no después de borrar

  const { rows } = await conexiones.query<{ email: string }>(`select email from auth."user"`);
  if (rows[0]) {
    console.log(`Ya hay un usuario, ${rows[0].email}. Lo que escribas ahora lo reemplaza y cierra todas sus sesiones.`);
    console.log("Para dejarlo como está, pulsa Ctrl + C.\n");
  }

  const correo = await preguntar("Correo: ", z.email("Ese correo no es válido."));
  const contrasena = await preguntar(
    `Contraseña, de ${CONTRASENA_MINIMA} caracteres o más (no se ve al escribirla): `,
    z.string().min(CONTRASENA_MINIMA, `Debe tener al menos ${CONTRASENA_MINIMA} caracteres.`).max(128, "Máximo 128 caracteres."),
    { secreta: true },
  );
  await preguntar("Repítela: ", z.literal(contrasena, "No es igual a la anterior."), { secreta: true });

  await conexiones.query(`delete from auth."user"`); // con él se van su contraseña y sus sesiones
  await api.signUpEmail({ body: { name: correo, email: correo, password: contrasena } });
  console.log(`\nListo. Ya puedes entrar a la app con ${correo}.`);
}

try {
  await crearUsuario();
} catch (error) {
  const faltanTablas = error instanceof Error && "code" in error && error.code === "42P01";
  console.error(faltanTablas ? "Faltan las tablas de acceso. Ejecuta primero «pnpm db:migrar»." : error);
  process.exitCode = 1;
} finally {
  terminal.close();
  await conexiones.end();
}

// Crea una cuenta, o cambia el nombre, el correo o la contraseña de una que ya existe.
//   pnpm usuario                 en la base de desarrollo
//   pnpm usuario --produccion    en la real, la de la app publicada
//
// Es la única forma, porque la app no tiene registro. Cada cuenta ve solo sus datos, y cambiarla no
// los toca. La contraseña la escribes tú aquí y no se ve; en la base queda solo su huella, de la que
// no se puede volver atrás.
import "./base.ts";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { betterAuth } from "better-auth";
import { z } from "zod";
import { conexiones } from "../src/prisma/db.ts";
import { CONTRASENA_MINIMA, opciones, secreto } from "../src/servidor/auth.ts";

type Cuenta = { id: string; name: string; email: string };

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

// Repite la pregunta hasta que la respuesta sirva. Si trae "igual", Enter deja lo que ya estaba.
async function preguntar(
  pregunta: string,
  regla: z.ZodType<string>,
  { secreta = false, igual }: { secreta?: boolean; igual?: string } = {},
) {
  for (;;) {
    if (secreta) process.stdout.write(pregunta);
    oculto = secreta;
    const respuesta = await terminal.question(secreta ? "" : pregunta);
    oculto = false;
    if (secreta) console.log();
    if (respuesta === "" && igual !== undefined) return igual;
    const { success, data, error } = regla.safeParse(respuesta);
    if (success) return data;
    console.log(`  ${error.issues[0].message}`);
  }
}

// La cuenta que vas a cambiar, o undefined si vas a crear una
async function elegir(cuentas: Cuenta[]): Promise<Cuenta | undefined> {
  if (cuentas.length === 0) return undefined;
  console.log("Cuentas:");
  for (const [i, { name, email }] of cuentas.entries()) console.log(`  ${i + 1}. ${name} (${email})`);
  const numeros = cuentas.map((_, i) => `${i + 1}`);
  const respuesta = await preguntar(
    "Escribe el número de la que quieres cambiar, o «nueva» para crear otra: ",
    z.string().trim().toLowerCase().pipe(z.enum([...numeros, "nueva"], "Escribe un número de la lista, o «nueva».")),
  );
  return cuentas[numeros.indexOf(respuesta)];
}

async function principal() {
  // La misma configuración de la app, pero con el registro abierto solo mientras corre este comando.
  const { api, $context } = betterAuth({
    ...opciones,
    secret: secreto(),
    emailAndPassword: { ...opciones.emailAndPassword, disableSignUp: false, autoSignIn: false },
  });
  const { internalAdapter, password } = await $context;

  const { rows: cuentas } = await conexiones.query<Cuenta>(
    `select id, name, email from auth."user" order by "createdAt"`,
  );
  const cuenta = await elegir(cuentas);
  const actual = (valor?: string) => (valor ? ` [${valor}]` : "");
  console.log(cuenta ? "\nPulsa Enter en lo que quieras dejar igual." : "\nCuenta nueva: empieza vacía y solo ve lo suyo.");

  const nombre = await preguntar(
    `Nombre, para el saludo${actual(cuenta?.name)}: `,
    z.string().trim().min(1, "Escribe un nombre.").max(20, "Máximo 20 caracteres, para que quepa en el saludo."),
    { igual: cuenta?.name },
  );
  const ajenos = cuentas.filter(({ id }) => id !== cuenta?.id).map(({ email }) => email);
  const correo = await preguntar(
    `Correo${actual(cuenta?.email)}: `,
    z
      .email("Ese correo no es válido.")
      .toLowerCase()
      .refine((escrito) => !ajenos.includes(escrito), "Ya hay otra cuenta con ese correo."),
    { igual: cuenta?.email },
  );
  const contrasena = await preguntar(
    `Contraseña${cuenta ? " nueva" : ""}, de ${CONTRASENA_MINIMA} caracteres o más (no se ve al escribirla): `,
    z.string().min(CONTRASENA_MINIMA, `Debe tener al menos ${CONTRASENA_MINIMA} caracteres.`).max(128, "Máximo 128 caracteres."),
    { secreta: true, igual: cuenta && "" },
  );
  if (contrasena) await preguntar("Repítela: ", z.literal(contrasena, "No es igual a la anterior."), { secreta: true });

  if (!cuenta) {
    await api.signUpEmail({ body: { name: nombre, email: correo, password: contrasena } });
  } else {
    // El id no cambia, y con él siguen siendo suyos la rutina y los entrenamientos.
    await internalAdapter.updateUser(cuenta.id, { name: nombre, email: correo });
    if (contrasena) {
      await internalAdapter.updatePassword(cuenta.id, await password.hash(contrasena));
      await internalAdapter.deleteUserSessions(cuenta.id);
    }
  }
  console.log(`\nListo. ${nombre} entra a la app con ${correo}.`);
  if (cuenta && contrasena) console.log("Sus sesiones se cerraron: hay que entrar otra vez, con la contraseña nueva.");
}

try {
  await principal();
} catch (error) {
  const faltanTablas = error instanceof Error && "code" in error && error.code === "42P01";
  console.error(faltanTablas ? "Faltan las tablas de acceso. Ejecuta primero «pnpm db:migrar»." : error);
  process.exitCode = 1;
} finally {
  terminal.close();
  await conexiones.end();
}

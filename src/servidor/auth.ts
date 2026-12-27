// Configuración de Better Auth, la librería que guarda las cuentas, cifra las contraseñas y lleva
// las sesiones. También la usan los comandos de "scripts/", por eso importa con ruta relativa.
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { PostgresDialect } from "kysely";
import { conexiones } from "../prisma/db.ts";
import { variable } from "./variables.ts";

const MINUTO = 60;
const DIA = 24 * 60 * MINUTO;

export const CONTRASENA_MINIMA = 12;

export const opciones = {
  // Better Auth no atiende ninguna dirección pública: solo la llama este servidor.
  baseURL: "http://localhost",
  database: {
    dialect: new PostgresDialect({ pool: conexiones }),
    type: "postgres",
    schemaName: "auth", // sus tablas van aparte de las tuyas
  },
  emailAndPassword: {
    enabled: true,
    disableSignUp: true, // nadie se registra: las cuentas las crea "pnpm usuario"
    minPasswordLength: CONTRASENA_MINIMA,
  },
  // Vence a los 90 días sin usar la app. Cada día que la abres, vuelve a contar.
  session: { expiresIn: 90 * DIA, updateAge: DIA },
  // Cinco intentos por minuto desde una misma conexión.
  rateLimit: { enabled: true, customRules: { "/sign-in/email": { window: MINUTO, max: 5 } } },
  advanced: {
    // Railway pone aquí la dirección de quien visita. No se puede inventar desde afuera.
    ipAddress: { ipAddressHeaders: ["x-real-ip"] },
    database: { joins: true }, // sesión y usuario en una sola consulta
    useSecureCookies: false, // lo decide "copiarCookies" en cada visita, según llegue por https o no
  },
} satisfies BetterAuthOptions;

// Con él se firman las cookies: quien lo tenga puede fabricar una.
export function secreto() {
  const valor = variable("BETTER_AUTH_SECRET");
  if (!valor) throw new Error("BETTER_AUTH_SECRET falta o es muy corto: nadie puede entrar.");
  return valor;
}

// Se crea al usarla por primera vez, así que construir la app no necesita el secreto.
const crear = () => betterAuth({ ...opciones, secret: secreto() });
let creada: ReturnType<typeof crear> | undefined;
export const auth = () => (creada ??= crear());

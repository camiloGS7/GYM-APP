import { Socket } from "node:net";
import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import { Pool } from "pg";
import { variable } from "../servidor/variables.ts";
import type { Contract } from "./contract";
import contractJson from "./contract.json" with { type: "json" };

// Si la base pasa 10 segundos en silencio, es mejor mostrar el error que esperar.
const LIMITE = 10_000;

function direccion() {
  const valor = variable("DATABASE_URL");
  if (!valor) {
    // Solo avisa, porque para construir la app no hace falta. No muestra el valor: lleva la clave.
    console.warn("DATABASE_URL falta o no es una dirección válida: la app no podrá leer la base.");
    return undefined;
  }
  const url = new URL(valor);
  // Neon la entrega con sslmode=require. Con verify-full, además de cifrar, se comprueba que el
  // servidor sea de verdad Neon. Hoy pg hace lo mismo con los dos, pero avisa que va a cambiar.
  if (url.searchParams.get("sslmode") === "require") url.searchParams.set("sslmode", "verify-full");
  return url.href;
}

// El límite va en la conexión y no en cada consulta: la que se queda muda se cierra, y así la reserva
// no se la presta a la siguiente visita.
function conLimite() {
  const conexion = new Socket();
  return conexion.setTimeout(LIMITE, () => conexion.destroy(new Error("La base no contestó a tiempo.")));
}

// Se conecta en la primera consulta, así que construir la app no necesita la base.
function abrirReserva() {
  const reserva = new Pool({
    connectionString: direccion(),
    connectionTimeoutMillis: LIMITE,
    idleTimeoutMillis: LIMITE - 1_000, // la que nadie usa se cierra antes de llegar al límite
    stream: conLimite,
  });

  // Cuando una conexión se corta, su consulta ya falla por su lado y la reserva abre otra. Sin estas
  // líneas, Node además lo toma por un error que nadie atendió, y eso puede cerrar la app.
  reserva.on("error", () => {});
  reserva.on("connect", (conexion) => conexion.on("error", () => {}));
  return reserva;
}

// Una sola reserva de conexiones para toda la app: las reutiliza en vez de abrir una por visita. Next
// carga este archivo una vez para las pantallas y otra para "api/", así que la reserva se guarda en
// "globalThis", lo único que comparten las dos copias.
const compartido = globalThis as typeof globalThis & { conexiones?: Pool };
export const conexiones = (compartido.conexiones ??= abrirReserva());

export const db = postgres({ contract: contractFromJson<Contract>(contractJson), pg: conexiones });

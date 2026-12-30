import { Socket } from "node:net";
import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import { Pool, type PoolClient } from "pg";
import { variable } from "../servidor/variables.ts";
import type { Contract } from "./contract";
import contractJson from "./contract.json" with { type: "json" };

// Si la base pasa 10 segundos en silencio, es mejor mostrar el error que esperar.
const LIMITE = 10_000;

// Abrir una conexión tarda más que leer una pantalla, así que la que nadie usa espera abierta a la siguiente visita.
// Neon duerme la base tras 5 minutos sin consultas y las corta todas: la app las cierra un poco antes.
const GUARDADA = 4.5 * 60_000;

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

// Se conecta en la primera consulta, así que construir la app no necesita la base.
function abrirReserva() {
  const reserva = new Pool({
    connectionString: direccion(),
    connectionTimeoutMillis: LIMITE,
    idleTimeoutMillis: GUARDADA,
    // A los 30 segundos sin uso pregunta si del otro lado sigue alguien. Si se cortó sin avisar, sale de la
    // reserva antes de que la use una visita.
    keepAlive: true,
    keepAliveInitialDelayMillis: 30_000,
  });

  // Cuando una conexión se corta, su consulta ya falla por su lado y la reserva abre otra. Sin estas
  // líneas, Node además lo toma por un error que nadie atendió, y eso puede cerrar la app.
  reserva.on("error", () => {});
  reserva.on("connect", (conexion) => conexion.on("error", () => {}));

  // El límite va en la conexión y no en cada consulta: la que se queda muda se cierra, y así la reserva no se la
  // presta a la siguiente visita. Las que están guardadas se cierran con ella, porque se cortaron por lo mismo.
  const guardadas = new Set<PoolClient>();
  const cortar = (muda: PoolClient) => {
    for (const { connection } of [muda, ...guardadas]) {
      connection.stream.destroy(new Error("La base no contestó a tiempo."));
    }
  };
  // Solo tiene que contestar mientras alguien la usa: guardada, el silencio es normal.
  const limitar = (conexion: PoolClient, ms: number) => {
    const { stream } = conexion.connection;
    if (stream instanceof Socket) stream.setTimeout(ms);
  };
  reserva.on("connect", (conexion) => conexion.connection.stream.on("timeout", () => cortar(conexion)));
  reserva.on("acquire", (conexion) => {
    guardadas.delete(conexion);
    limitar(conexion, LIMITE);
  });
  reserva.on("release", (_error, conexion) => {
    limitar(conexion, 0);
    guardadas.add(conexion);
  });
  reserva.on("remove", (conexion) => guardadas.delete(conexion));
  return reserva;
}

// Una sola reserva de conexiones para toda la app: las reutiliza en vez de abrir una por visita. Next
// carga este archivo una vez para las pantallas y otra para "api/", así que la reserva se guarda en
// "globalThis", lo único que comparten las dos copias.
const compartido = globalThis as typeof globalThis & { conexiones?: Pool };
export const conexiones = (compartido.conexiones ??= abrirReserva());

export const db = postgres({ contract: contractFromJson<Contract>(contractJson), pg: conexiones });

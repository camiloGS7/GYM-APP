import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import type { Contract } from "./contract";
import contractJson from "./contract.json" with { type: "json" };

// Si en 10 segundos la base no conecta o no contesta, es mejor mostrar el error que esperar.
const LIMITE = 10_000;

function direccion() {
  const valor = process.env.DATABASE_URL ?? "";
  if (!URL.canParse(valor)) {
    // Solo avisa, porque para construir la app no hace falta. No muestra el valor: lleva la clave.
    console.warn("DATABASE_URL falta o no es una dirección válida: la app no podrá leer la base.");
    return undefined;
  }
  const url = new URL(valor);
  url.searchParams.set("query_timeout", String(LIMITE));
  // Neon la entrega con sslmode=require. Con verify-full, además de cifrar, se comprueba que el
  // servidor sea de verdad Neon. Hoy pg hace lo mismo con los dos, pero avisa que va a cambiar.
  if (url.searchParams.get("sslmode") === "require") url.searchParams.set("sslmode", "verify-full");
  return url.href;
}

// Un solo cliente para toda la app: reutiliza las conexiones en vez de abrir una por visita.
// Se conecta en la primera consulta, así que construir la app no necesita la base.
export const db = postgres({
  contract: contractFromJson<Contract>(contractJson),
  url: direccion(),
  poolOptions: { connectionTimeoutMillis: LIMITE },
});

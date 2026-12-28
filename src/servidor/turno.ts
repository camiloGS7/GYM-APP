import "server-only";
import { db } from "@/prisma/db";

export type Tablas = typeof db.orm.public;

// Hace esos cambios en una transacción, o ninguno. Dos a la vez de la misma cuenta (el teléfono y el
// computador, o dos toques seguidos) partirían de los mismos datos y uno borraría al otro. Con el bloqueo,
// el segundo espera a que termine el primero.
export function enTurno<Resultado>(usuarioId: string, hacer: (t: Tablas) => Promise<Resultado>) {
  return db.transaction(async (tx) => {
    await tx.orm.auth.Usuario.where({ id: usuarioId }).forNoKeyUpdate().first();
    return hacer(tx.orm.public);
  });
}

// La base no aceptó una fila porque ya hay otra con el mismo nombre, id o día.
export function esRepetido(error: unknown) {
  return error instanceof Error && "sqlState" in error && error.sqlState === "23505";
}

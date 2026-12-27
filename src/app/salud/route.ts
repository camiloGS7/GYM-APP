import { connection } from "next/server";
import { variablesPorPoner } from "@/servidor/variables";

// Railway llama a esta ruta antes de publicar una versión: si responde con error, deja la anterior.
// No consulta la base de datos: si ella falla, reiniciar la app no la arregla.
export async function GET() {
  await connection(); // revisa las variables en cada visita, y no al construir la app
  const faltan = variablesPorPoner();
  if (faltan.length === 0) return Response.json({ estado: "bien" });
  const estado = `Faltan variables de entorno, o están mal escritas: ${faltan.join(", ")}`;
  console.error(estado); // de una versión que no se publica solo se puede leer el registro
  return Response.json({ estado }, { status: 503 });
}

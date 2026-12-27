// Railway llama a esta ruta para saber si la app responde.
// No consulta la base de datos: si ella falla, reiniciar la app no la arregla.
export function GET() {
  return Response.json({ estado: "bien" });
}

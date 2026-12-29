import { leerCuaderno } from "@/servidor/cuaderno";
import { exigirSesion } from "@/servidor/sesion";

// El mismo que recibe Hoy. El teléfono lo pide por aquí para poner al día su copia sin cambiar de pantalla.
export async function GET() {
  const usuario = await exigirSesion();
  const headers = { "cache-control": "private, no-store" }; // es tuyo y cambia: que nadie guarde una copia
  return Response.json(await leerCuaderno(usuario), { headers });
}

import { hayQueRenovar } from "@/servidor/avisos";
import { clavePublica } from "@/servidor/envio";
import { exigirSesion } from "@/servidor/sesion";
import { EndpointActual } from "@/servidor/validar";

// Al abrir la app, el navegador pregunta si todavía sirve la dirección que tiene para los avisos. Si hay que
// cambiarla, recibe la clave para pedir otra. Si está bien, o aquí no los activaste, null.
export async function POST(peticion: Request) {
  const usuario = await exigirSesion();
  const actual = EndpointActual.safeParse(await peticion.json().catch(() => undefined));
  if (!actual.success) return new Response(null, { status: 400 });
  return Response.json((await hayQueRenovar(usuario.sesionId, actual.data.endpoint)) ? clavePublica() : null);
}

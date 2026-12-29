import "server-only";
import type { z } from "zod";
import type { Usuario } from "./sesion";

// Aquí llega la cola del teléfono: cada serie que confirmas y cada vaso de agua. No son acciones del servidor, como
// las de Ajustes, por dos razones: Next.js las hace esperar turno entre ellas y con la navegación, y su dirección
// cambia en cada publicación. Estas son siempre las mismas, así que una app abierta desde ayer sigue guardando.
export async function recibirEnvio<Envio extends { usuarioId: string }>(
  peticion: Request,
  usuario: Usuario,
  forma: z.ZodType<Envio>,
  guardar: (usuarioId: string, envio: Envio) => Promise<boolean>,
) {
  const envio = forma.safeParse(await peticion.json().catch(() => null));
  if (!envio.success) return new Response(null, { status: 400 });
  // En otra ventana del navegador entró otra cuenta. Lo que falta por guardar espera a que vuelva su dueño.
  if (envio.data.usuarioId !== usuario.id) return new Response(null, { status: 403 });
  if (!(await guardar(usuario.id, envio.data))) return new Response(null, { status: 409 });
  return Response.json({ guardadoEn: Date.now() });
}

import { guardarCambio } from "@/servidor/entrenamiento";
import { exigirSesion } from "@/servidor/sesion";
import { CambioDelDia } from "@/servidor/validar";

// Aquí llega cada serie que confirmas. No es una acción del servidor, como las de Ajustes, por dos razones:
// Next.js las hace esperar turno entre ellas y con la navegación, y su dirección cambia en cada publicación.
// Esta es siempre la misma, así que una app abierta desde ayer sigue guardando.
export async function PUT(peticion: Request) {
  const usuario = await exigirSesion();
  const envio = CambioDelDia.safeParse(await peticion.json().catch(() => null));
  if (!envio.success) return new Response(null, { status: 400 });
  // En otra ventana del navegador entró otra cuenta. Lo que falta por guardar espera a que vuelva su dueño.
  if (envio.data.usuarioId !== usuario.id) return new Response(null, { status: 403 });
  if (!(await guardarCambio(usuario.id, envio.data))) return new Response(null, { status: 409 });
  return Response.json({ guardadoEn: Date.now() });
}

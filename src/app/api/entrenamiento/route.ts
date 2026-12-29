import { guardarCambio } from "@/servidor/entrenamiento";
import { recibirEnvio } from "@/servidor/envios";
import { exigirSesion } from "@/servidor/sesion";
import { CambioDelDia } from "@/servidor/validar";

export async function PUT(peticion: Request) {
  const usuario = await exigirSesion();
  return recibirEnvio(peticion, usuario, CambioDelDia, guardarCambio);
}

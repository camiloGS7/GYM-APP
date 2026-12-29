import { guardarAgua } from "@/servidor/agua";
import { recibirEnvio } from "@/servidor/envios";
import { exigirSesion } from "@/servidor/sesion";
import { CambioDeAgua } from "@/servidor/validar";

export async function PUT(peticion: Request) {
  const usuario = await exigirSesion();
  return recibirEnvio(peticion, usuario, CambioDeAgua, guardarAgua);
}

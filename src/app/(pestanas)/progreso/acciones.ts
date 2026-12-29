"use server";

import * as progreso from "@/servidor/progreso";
import { exigirSesion } from "@/servidor/sesion";
import { MedidasGuardadas } from "@/servidor/validar";

// Tu peso y tus medidas de un día. Si van todas vacías, borra lo de ese día.
export async function guardarMedidas(medidas: MedidasGuardadas): Promise<void> {
  const usuario = await exigirSesion();
  await progreso.guardarMedidas(usuario.id, MedidasGuardadas.parse(medidas));
}

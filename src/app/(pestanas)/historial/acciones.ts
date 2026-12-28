"use server";

import type { empacar } from "@/lib/cola";
import { diaEnBogota, type Fecha as FechaISO } from "@/lib/fechas";
import * as entrenamiento from "@/servidor/entrenamiento";
import * as historial from "@/servidor/historial";
import { exigirSesion } from "@/servidor/sesion";
import { CambioDelDia, DiaPasado, Fecha, MotivoGuardado } from "@/servidor/validar";

// Responden por qué no se pudo guardar, o nada si todo salió bien.
type Respuesta = Promise<{ fallo?: string }>;

const YA_CAMBIO = "Ese día cambió mientras lo veías. Aquí está como quedó: revísalo y vuelve a intentarlo.";

// Una serie de un día que ya pasó: nueva, corregida o borrada. Las de hoy van por la cola.
export async function corregirDia(envio: ReturnType<typeof empacar>): Respuesta {
  const usuario = await exigirSesion();
  const cambio = CambioDelDia.parse(envio);
  const seGuardo = cambio.usuarioId === usuario.id && (await entrenamiento.guardarCambio(usuario.id, cambio, false));
  return seGuardo ? {} : { fallo: YA_CAMBIO };
}

export async function borrarDia(fecha: FechaISO): Respuesta {
  const usuario = await exigirSesion();
  const dia = Fecha.parse(fecha);
  // Lo de hoy puede tener series por enviar en el teléfono, que lo crearían otra vez.
  if (dia >= diaEnBogota(new Date())) return { fallo: "Lo de hoy se corrige serie por serie." };
  await historial.borrarEntrenamiento(usuario.id, dia);
  return {};
}

export async function registrarDia(dia: DiaPasado): Respuesta {
  const usuario = await exigirSesion();
  const seGuardo = await historial.registrarDia(usuario.id, DiaPasado.parse(dia));
  return seGuardo ? {} : { fallo: YA_CAMBIO };
}

export async function guardarMotivo(motivo: MotivoGuardado): Respuesta {
  const usuario = await exigirSesion();
  await historial.guardarMotivo(usuario.id, MotivoGuardado.parse(motivo));
  return {};
}

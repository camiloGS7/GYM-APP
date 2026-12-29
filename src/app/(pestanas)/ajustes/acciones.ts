"use server";

import { headers } from "next/headers";
import type { AjustesAgua } from "@/lib/agua";
import type { AjustesAvisos, Suscripcion } from "@/lib/avisos";
import type { DatosEjercicio } from "@/lib/ejercicios";
import type { Borrador } from "@/lib/rutina";
import * as agua from "@/servidor/agua";
import { auth } from "@/servidor/auth";
import * as avisos from "@/servidor/avisos";
import * as ejercicios from "@/servidor/ejercicios";
import * as rutina from "@/servidor/rutina";
import { copiarCookies, exigirSesion } from "@/servidor/sesion";
import {
  Borradores,
  DatosDeAgua,
  DatosDeAvisos,
  DatosDeEjercicio,
  DatosDeSuscripcion,
  Id,
} from "@/servidor/validar";

// A una acción la puede llamar cualquiera, no solo estos botones. Por eso todas empiezan igual: de
// quién es la sesión y, después, si los datos tienen la forma correcta.

export async function guardarRutina(borradores: Borrador[]) {
  const usuario = await exigirSesion();
  return rutina.guardarDias(usuario.id, Borradores.parse(borradores));
}

export async function guardarEjercicio(datos: DatosEjercicio, id?: string) {
  const usuario = await exigirSesion();
  return ejercicios.guardarEjercicio(usuario.id, DatosDeEjercicio.parse(datos), Id.optional().parse(id));
}

export async function archivarEjercicio(id: string) {
  const usuario = await exigirSesion();
  await rutina.archivarEjercicio(usuario.id, Id.parse(id));
}

export async function recuperarEjercicio(id: string) {
  const usuario = await exigirSesion();
  await ejercicios.recuperarEjercicio(usuario.id, Id.parse(id));
}

export async function guardarAgua(ajustes: AjustesAgua) {
  const usuario = await exigirSesion();
  await agua.guardarAjustesDeAgua(usuario.id, DatosDeAgua.parse(ajustes));
}

export async function guardarAvisos(ajustes: AjustesAvisos) {
  const usuario = await exigirSesion();
  await avisos.guardarAjustesDeAvisos(usuario.id, DatosDeAvisos.parse(ajustes));
}

// Las tres que siguen son sobre el navegador desde el que las llamas.

export async function activarAvisos(suscripcion: Suscripcion) {
  const usuario = await exigirSesion();
  await avisos.activarDispositivo(usuario.id, usuario.sesionId, DatosDeSuscripcion.parse(suscripcion));
}

export async function apagarAvisos() {
  const usuario = await exigirSesion();
  await avisos.quitarDispositivo(usuario.sesionId);
}

export async function probarAvisos() {
  const usuario = await exigirSesion();
  return avisos.enviarPrueba(usuario.sesionId);
}

// Borra la sesión en la base y la cookie en este navegador. Tus otros dispositivos siguen dentro. Con la sesión se
// va también el permiso de mandarle avisos a este.
export async function salir() {
  await copiarCookies(await auth().api.signOut({ headers: await headers(), asResponse: true }));
}

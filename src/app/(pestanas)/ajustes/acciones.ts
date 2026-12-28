"use server";

import { headers } from "next/headers";
import type { DatosEjercicio } from "@/lib/ejercicios";
import type { Borrador } from "@/lib/rutina";
import { auth } from "@/servidor/auth";
import * as ejercicios from "@/servidor/ejercicios";
import * as rutina from "@/servidor/rutina";
import { copiarCookies, exigirSesion } from "@/servidor/sesion";
import { Borradores, DatosDeEjercicio, Id } from "@/servidor/validar";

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

// Borra la sesión en la base y la cookie en este navegador. Tus otros dispositivos siguen dentro.
export async function salir() {
  await copiarCookies(await auth().api.signOut({ headers: await headers(), asResponse: true }));
}

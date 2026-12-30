import "server-only";
import { parseSetCookieHeader, toCookieOptions } from "better-auth/cookies";
import { io } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./auth.ts";

export type Usuario = { id: string; nombre: string };
export type Visita = Usuario & { sesionId: string }; // cada navegador en el que entras tiene su sesión

// ¿De quién es esta visita? Null si no trae una sesión que exista en la base y no haya vencido.
// Con "cache" se pregunta una sola vez por visita, aunque varias partes de la pantalla lo necesiten.
export const quienVisita = cache(async (): Promise<Visita | null> => {
  await io(); // de aquí no se pasa al construir la app ni al precargar una pantalla: solo en una visita
  const abierta = await auth().api.getSession({ headers: await headers() });
  return abierta && { id: abierta.user.id, nombre: abierta.user.name, sesionId: abierta.session.id };
});

// La primera línea de todo lo que lea o cambie datos. "proxy.ts" ya frena a quien no trae cookie,
// pero solo aquí se sabe si esa sesión sigue abierta y de quién es. Con el id que devuelve se filtra
// cada consulta: así nadie ve ni cambia lo de otra cuenta.
export async function exigirSesion(): Promise<Visita> {
  return (await quienVisita()) ?? redirect("/entrar");
}

const CUATROCIENTOS_DIAS = 400 * 24 * 60 * 60; // lo máximo que un navegador guarda una cookie

// Pasa a tu navegador las cookies que respondió Better Auth.
export async function copiarCookies(respuesta: Response) {
  const porHttps = (await headers()).get("x-forwarded-proto")?.startsWith("https") ?? false;
  const navegador = await cookies();
  for (const [nombre, cookie] of parseSetCookieHeader(respuesta.headers.get("set-cookie") ?? "")) {
    const { maxAge = 0, ...opcionesCookie } = toCookieOptions(cookie);
    navegador.set(nombre, cookie.value, {
      ...opcionesCookie,
      secure: porHttps, // en internet, nunca viaja sin cifrar
      // Cuándo vence la sesión lo decide la base. La cookie solo tiene que durar más que ella.
      maxAge: maxAge > 0 ? CUATROCIENTOS_DIAS : 0,
    });
  }
}

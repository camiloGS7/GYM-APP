import "server-only";
import { parseSetCookieHeader, toCookieOptions } from "better-auth/cookies";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./auth.ts";

// ¿Quien visita tiene una sesión que existe en la base y no ha vencido?
// Con "cache" se pregunta una sola vez por visita, aunque varias partes de la pantalla lo necesiten.
export const haySesion = cache(async () => {
  const visita = await headers(); // va primero: al construir la app no hay visita, y de aquí no pasa
  return (await auth().api.getSession({ headers: visita })) !== null;
});

// La primera línea de todo lo que lea o cambie tus datos. "proxy.ts" ya frena a quien no trae
// cookie, pero solo aquí se sabe si esa sesión sigue abierta.
export async function exigirSesion() {
  if (!(await haySesion())) redirect("/entrar");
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

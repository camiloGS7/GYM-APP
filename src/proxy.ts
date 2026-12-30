import { getSessionCookie } from "better-auth/cookies";
import { constantTimeEqual, makeSignature } from "better-auth/crypto";
import { NextResponse, type NextRequest } from "next/server";
import { variable } from "./servidor/variables";

// El portero: pasa por aquí toda visita antes de llegar a una pantalla. Lo que no está en esta
// lista pide sesión, así que una pantalla nueva nace protegida.
const SIN_SESION = new Set([
  "/entrar",
  "/salud", // la revisa el hosting
  "/sin-conexion", // no lleva datos de nadie: queda guardada en el navegador para cuando no hay señal
  // Los archivos que el iPhone lee para instalar la app
  "/manifest.webmanifest",
  "/icon.svg",
  "/apple-icon.png",
  "/icono-192.png",
  "/icono-512.png",
  "/inicio-iphone-15-pro.png",
]);

export async function proxy(visita: NextRequest) {
  if (SIN_SESION.has(visita.nextUrl.pathname)) return NextResponse.next();
  // Así pregunta Next.js, cada pocos segundos, si ya volvió la señal. Le basta con que alguien conteste: sin esto, cada
  // vez se prepararía la pantalla entera, con sus consultas a la base, para no mostrarla.
  if (visita.method === "HEAD") return new NextResponse(null, { status: 204 });
  if (await traeCookieFirmada(visita)) return NextResponse.next();
  // Un botón que llama al servidor no sabe seguir un salto normal: lo toma por un fallo. Next.js
  // espera el destino en esta cabecera.
  if (visita.method === "POST" && visita.headers.has("next-action")) {
    return new NextResponse(null, { headers: { "x-action-redirect": "/entrar;replace" } });
  }
  return NextResponse.redirect(new URL("/entrar", visita.url));
}

// Solo comprueba que la cookie la hizo esta app, sin ir a la base: corre en cada visita y debe ser
// rápido. Si esa sesión sigue abierta lo comprueba "exigirSesion", junto a los datos.
async function traeCookieFirmada(visita: NextRequest) {
  const cookie = getSessionCookie(visita);
  const secreto = variable("BETTER_AUTH_SECRET");
  if (!cookie || !secreto) return false;
  const punto = cookie.lastIndexOf(".");
  return constantTimeEqual(cookie.slice(punto + 1), await makeSignature(cookie.slice(0, punto), secreto));
}

// Los archivos de código y estilos no llevan datos tuyos y la pantalla para entrar los necesita.
export const config = { matcher: "/((?!_next/static/).*)" };

import { readdirSync } from "node:fs";
import { dirname } from "node:path/posix";
import { makeSignature } from "better-auth/crypto";
import { unstable_doesMiddlewareMatch as pasaPorElPortero } from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { config, proxy } from "./proxy";

const SECRETO = "solo-para-esta-prueba-con-mas-de-32-letras";

beforeEach(() => void vi.stubEnv("BETTER_AUTH_SECRET", SECRETO));
afterEach(() => void vi.unstubAllEnvs());

// ¿A dónde llega quien visita esa ruta con esa cookie?
async function visitar(ruta: string, cookie?: string) {
  const headers = cookie === undefined ? undefined : { cookie: `better-auth.session_token=${encodeURIComponent(cookie)}` };
  const respuesta = await proxy(new NextRequest(new URL(ruta, "http://localhost"), { headers }));
  return new URL(respuesta.headers.get("location") ?? ruta, "http://localhost").pathname;
}

const firmar = async (sesion: string, secreto = SECRETO) => `${sesion}.${await makeSignature(sesion, secreto)}`;

// Todas las direcciones de la app, leídas de las carpetas: una pantalla nueva entra sola a la prueba.
function rutasDeLaApp() {
  const archivos = (carpeta: string) =>
    readdirSync(carpeta, { recursive: true }).map((archivo) => String(archivo).replaceAll("\\", "/"));
  const pantallas = archivos("src/app")
    .filter((archivo) => /(page\.tsx|route\.ts)$/.test(archivo))
    // "(pestanas)/ajustes/page.tsx" es "/ajustes": los paréntesis agrupan, pero no salen en la dirección
    .map((archivo) => `/${dirname(archivo).replace(/\([^)]+\)\/?/g, "")}`);
  const publicos = archivos("public").map((archivo) => `/${archivo}`);
  return [...pantallas, ...publicos, "/manifest.webmanifest", "/icon.svg", "/apple-icon.png"];
}

describe("sin sesión", () => {
  test("solo se abren la pantalla para entrar, /salud y lo que el iPhone lee para instalar la app", async () => {
    const abiertas = [];
    for (const ruta of rutasDeLaApp()) if ((await visitar(ruta)) === ruta) abiertas.push(ruta);

    expect(abiertas.sort()).toEqual([
      "/apple-icon.png",
      "/entrar",
      "/icon.svg",
      "/icono-192.png",
      "/icono-512.png",
      "/inicio-iphone-15-pro.png",
      "/manifest.webmanifest",
      "/salud",
      "/sin-conexion",
    ]);
  });

  test.each(["/", "/historial", "/ajustes", "/entrenamiento", "/no-existe", "/entrar/otra", "/salud/otra"])(
    "%s lleva a Entrar",
    async (ruta) => expect(await visitar(ruta)).toBe("/entrar"),
  );

  // Next.js manda las acciones como visitas POST a la pantalla abierta, con esta cabecera
  test("una acción tampoco pasa, y recibe el destino como Next.js lo espera", async () => {
    const accion = new NextRequest("http://localhost/ajustes", { method: "POST", headers: { "next-action": "60ab" } });
    const respuesta = await proxy(accion);
    expect(respuesta.headers.get("x-middleware-next")).toBeNull();
    expect(respuesta.headers.get("x-action-redirect")).toBe("/entrar;replace");
  });
});

describe("con cookie", () => {
  test("pasa la que firmó esta app", async () => {
    expect(await visitar("/ajustes", await firmar("sesion"))).toBe("/ajustes");
  });

  test("no pasa la inventada, la alterada ni la firmada con otro secreto", async () => {
    const buena = await firmar("sesion");
    const malas = [
      "",
      ".",
      "sesion",
      "sesion.",
      buena.replace("sesion", "otra"),
      buena.slice(0, -4),
      await firmar("sesion", "otro-secreto-con-mas-de-32-caracteres"),
    ];
    for (const mala of malas) expect(await visitar("/ajustes", mala), mala).toBe("/entrar");
  });

  test("sin secreto configurado no pasa nadie", async () => {
    vi.stubEnv("BETTER_AUTH_SECRET", "");
    expect(await visitar("/ajustes", await firmar("sesion"))).toBe("/entrar");
  });
});

test("el portero ve todo menos los archivos de código y estilos", () => {
  const ve = (url: string) => pasaPorElPortero({ config, nextConfig: {}, url });
  for (const ruta of [...rutasDeLaApp(), "/_next/image", "/_next/data/x.json", "/api/algo"]) expect(ve(ruta), ruta).toBe(true);
  expect(ve("/_next/static/chunks/app.js")).toBe(false);
});

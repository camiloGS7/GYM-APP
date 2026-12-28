import { globSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

// A una acción del servidor, o a una dirección que recibe datos, la puede llamar cualquiera desde fuera de
// la app. Esta prueba lee el código y falla si a una nueva se le olvida empezar por la sesión.

const PARA_TODOS = ["entrar", "salir", "GET /salud"]; // se usan sin sesión

const acciones = globSync(["src/app/**/acciones.ts", "src/app/**/route.ts"]).flatMap((archivo) => {
  const codigo = readFileSync(archivo, "utf8");
  const direccion = archivo.replaceAll("\\", "/").match(/^src\/app(\/.*)\/route\.ts$/)?.[1];
  return [...codigo.matchAll(/^export async function (\w+)\([^]*?\{\r?\n\s*(.*)/gm)].map(([, funcion, primeraLinea]) => {
    return { nombre: direccion ? `${funcion} ${direccion}` : funcion, primeraLinea };
  });
});

it("encuentra las acciones y las direcciones", () => {
  const nombres = acciones.map(({ nombre }) => nombre);
  expect(nombres).toEqual(expect.arrayContaining([...PARA_TODOS, "guardarRutina", "PUT /api/entrenamiento"]));
});

it.each(acciones.filter(({ nombre }) => !PARA_TODOS.includes(nombre)))("$nombre exige sesión", ({ primeraLinea }) => {
  expect(primeraLinea).toBe("const usuario = await exigirSesion();");
});

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { crearEnvio, type Envio } from "./cola";
import { empezar } from "./entrenamiento";
import type { Hoy } from "./hoy";
import { copiarEnCurso, copiarEnvios, FORMATO, recordar } from "./recuerdo";
import type { EnCurso } from "./sincronizar";

// Lo mínimo del almacén del navegador, que en las pruebas no existe
function almacen() {
  const datos = new Map<string, string>();
  return {
    getItem: (clave: string) => datos.get(clave) ?? null,
    setItem: (clave: string, valor: string) => void datos.set(clave, valor),
    removeItem: (clave: string) => void datos.delete(clave),
    datos,
  };
}

const hoy: Hoy = {
  usuario: { id: "ana", nombre: "Ana" },
  fecha: "2027-01-12",
  leidoEn: 100,
  esEjemplo: false,
  racha: 0,
  mejorRacha: 0,
  semana: [],
  plan: null,
  sinEjercicios: null,
  falta: null,
  manana: null,
  entrenamiento: null,
  alternativas: [],
};
const prensa = { id: "prensa", nombre: "Prensa", grupo: "cuadriceps", usaPeso: true, saltoKg: 2.5 } as const;
const plan = [{ ...prensa, nota: null, anteriores: [], series: 3, repsMin: 8, repsMax: 12 }];
const enCurso: EnCurso = { hoy, entrenamiento: empezar("Pierna", plan, null, "2027-01-12T23:00:00.000Z") };
const envio: Envio = crearEnvio(hoy, enCurso.entrenamiento, { tipo: "quitar", serieId: "a" });

let guardado: ReturnType<typeof almacen>;
beforeEach(() => {
  guardado = almacen();
  vi.stubGlobal("localStorage", guardado);
});
afterEach(() => vi.unstubAllGlobals());

describe("la copia en el navegador", () => {
  test("devuelve lo que se copió, y cada cuenta ve solo lo suyo", () => {
    copiarEnvios("ana", [envio]);
    copiarEnCurso("ana", enCurso);
    expect(recordar("ana")).toEqual({ envios: [envio], enCurso });
    expect(recordar("beto")).toEqual({ envios: [], enCurso: null });
  });

  test("no deja nada cuando ya no hace falta", () => {
    copiarEnvios("ana", [envio]);
    copiarEnCurso("ana", enCurso);
    copiarEnvios("ana", []);
    copiarEnCurso("ana", null);
    expect(guardado.datos.size).toBe(0);
  });

  test("lo que quedó a medias o de una versión con otra forma no se usa", () => {
    copiarEnvios("ana", [envio]);
    copiarEnCurso("ana", enCurso);
    for (const [clave, valor] of guardado.datos) {
      if (clave.includes("en-curso")) guardado.datos.set(clave, valor.replace(`"formato":${FORMATO}`, '"formato":0'));
    }
    expect(recordar("ana")).toEqual({ envios: [envio], enCurso: null });
    for (const clave of guardado.datos.keys()) guardado.datos.set(clave, '[{"a');
    expect(recordar("ana")).toEqual({ envios: [], enCurso: null });
  });

  test("si el navegador no deja guardar, la app sigue", () => {
    const negarse = () => {
      throw new Error("QuotaExceededError");
    };
    vi.stubGlobal("localStorage", { getItem: negarse, setItem: negarse, removeItem: negarse });
    expect(() => copiarEnvios("ana", [envio])).not.toThrow();
    expect(() => copiarEnCurso("ana", null)).not.toThrow();
    expect(recordar("ana")).toEqual({ envios: [], enCurso: null });
  });
});

// Una versión nueva de la app se encuentra con lo que copió la anterior. Si esta prueba falla es que cambió la
// forma de lo que se copia: súbele uno a FORMATO y actualiza la lista.
test("lo que se copia tiene la forma del formato 1", () => {
  expect(FORMATO).toBe(1);
  const { entrenamiento } = enCurso;
  expect(Object.keys(entrenamiento).sort().join(" ")).toBe(
    "actual corrigiendo despues ejercicios iniciadoEn nombre recupera terminadoEn",
  );
  expect(Object.keys(entrenamiento.ejercicios[0]).sort().join(" ")).toBe(
    "anteriores grupo hechas id nombre nota notaDeHoy repsMax repsMin saltoKg series sustituyeA usaPeso",
  );
  expect(Object.keys(enCurso.hoy).sort().join(" ")).toBe(
    "alternativas entrenamiento esEjemplo falta fecha leidoEn manana mejorRacha plan racha semana sinEjercicios usuario",
  );
});

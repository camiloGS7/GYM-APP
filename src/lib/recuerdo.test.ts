import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { AGUA_INICIAL } from "./agua";
import { crearEnvio, type Envio } from "./cola";
import type { Cuaderno } from "./cuaderno";
import { empezar } from "./entrenamiento";
import type { Hoy } from "./hoy";
import {
  copiarCuaderno,
  copiarEnCurso,
  copiarEnvios,
  FORMATO,
  olvidar,
  recordar,
  recordarCuenta,
  ultimaCuenta,
} from "./recuerdo";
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
const cuaderno: Cuaderno = {
  usuario: hoy.usuario,
  hoy: hoy.fecha,
  leidoEn: 100,
  esEjemplo: false,
  rutinas: [
    {
      vigenteDesde: "2027-01-04",
      dias: [{ id: "martes", diaSemana: 2, nombre: "Pierna", esDescanso: false, ejercicios: 1 }],
    },
  ],
  planes: { martes: [{ ejercicioId: "prensa", series: 3, repsMin: 8, repsMax: 12 }] },
  entrenamientos: [{ fecha: "2027-01-05", cubreFecha: "2027-01-05" }],
  catalogo: [{ ...prensa, nota: null, archivado: false, veces: [{ fecha: "2027-01-05", series: [] }] }],
  entrenamiento: null,
  agua: { tomas: [{ id: "a", ml: 200, tomadaEn: "2027-01-12T23:00:00.000Z" }], ajustes: AGUA_INICIAL },
};
const nada = { envios: [], enCurso: null, cuaderno: null };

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
    copiarCuaderno("ana", cuaderno);
    expect(recordar("ana")).toEqual({ envios: [envio], enCurso, cuaderno });
    expect(recordar("beto")).toEqual(nada);
  });

  test("al cerrar la sesión solo queda lo que falta por enviar", () => {
    copiarEnvios("ana", [envio]);
    copiarEnCurso("ana", enCurso);
    copiarCuaderno("ana", cuaderno);
    recordarCuenta("ana");
    expect(ultimaCuenta()).toBe("ana");
    olvidar("ana");
    expect(recordar("ana")).toEqual({ ...nada, envios: [envio] });
    expect(ultimaCuenta()).toBeNull();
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
    copiarCuaderno("ana", cuaderno);
    for (const [clave, valor] of guardado.datos) {
      guardado.datos.set(clave, valor.replace(`"formato":${FORMATO}`, '"formato":0'));
    }
    expect(recordar("ana")).toEqual({ ...nada, envios: [envio] });
    for (const clave of guardado.datos.keys()) guardado.datos.set(clave, '[{"a');
    expect(recordar("ana")).toEqual(nada);
  });

  test("si el navegador no deja guardar, la app sigue", () => {
    const negarse = () => {
      throw new Error("QuotaExceededError");
    };
    vi.stubGlobal("localStorage", { getItem: negarse, setItem: negarse, removeItem: negarse });
    expect(() => copiarEnvios("ana", [envio])).not.toThrow();
    expect(() => copiarEnCurso("ana", null)).not.toThrow();
    expect(() => copiarCuaderno("ana", cuaderno)).not.toThrow();
    expect(recordar("ana")).toEqual(nada);
  });
});

// Una versión nueva de la app se encuentra con lo que copió la anterior. Si esta prueba falla es que cambió la
// forma de lo que se copia: súbele uno a FORMATO y actualiza la lista.
test("lo que se copia tiene la forma del formato 2", () => {
  expect(FORMATO).toBe(2);
  const forma = (cosa: object) => Object.keys(cosa).sort().join(" ");
  const { entrenamiento } = enCurso;
  expect(forma(entrenamiento)).toBe(
    "actual corrigiendo descanso despues ejercicios iniciadoEn nombre recupera terminadoEn",
  );
  expect(forma(entrenamiento.ejercicios[0])).toBe(
    "anteriores grupo hechas id nombre nota notaDeHoy repsMax repsMin saltoKg series sustituyeA usaPeso",
  );
  expect(forma(enCurso.hoy)).toBe(
    "alternativas entrenamiento esEjemplo falta fecha leidoEn manana mejorRacha plan racha semana sinEjercicios usuario",
  );
  expect(forma(cuaderno)).toBe(
    "agua catalogo entrenamiento entrenamientos esEjemplo hoy leidoEn planes rutinas usuario",
  );
  expect(forma(cuaderno.catalogo[0])).toBe("archivado grupo id nombre nota saltoKg usaPeso veces");
  expect(forma(cuaderno.agua.ajustes)).toBe("envases metaDescanso metaEntreno");
});

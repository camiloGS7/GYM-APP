import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { AGUA_INICIAL } from "./agua";
import { AVISOS_INICIALES } from "./avisos";
import { crearEnvio, type Envio } from "./cola";
import { SIN_COPIAS, type Ajustes } from "./copias";
import type { Cuaderno } from "./cuaderno";
import { empezar } from "./entrenamiento";
import type { Historial } from "./historial";
import type { Hoy } from "./hoy";
import type { Progreso } from "./progreso";
import {
  copiarCuaderno,
  copiarEnCurso,
  copiarEnvios,
  copiarLectura,
  FORMATO,
  FORMATO_COPIAS,
  olvidar,
  recordar,
  recordarCuenta,
  ultimaCuenta,
} from "./recuerdo";
import type { EnCurso } from "./sincronizar";

// Lo mínimo del almacén del navegador, que en las pruebas no existe. "Cabe" es cuántas letras guarda en total.
function almacen(cabe = Infinity) {
  const datos = new Map<string, string>();
  return {
    getItem: (clave: string) => datos.get(clave) ?? null,
    setItem(clave: string, valor: string) {
      const otros = [...datos].filter(([otra]) => otra !== clave);
      if (otros.reduce((suma, [, otro]) => suma + otro.length, valor.length) > cabe) throw new Error("No cabe");
      datos.set(clave, valor);
    },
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
const historial: Historial = {
  usuarioId: "ana",
  hoy: hoy.fecha,
  leidoEn: 100,
  esEjemplo: false,
  rutinas: cuaderno.rutinas,
  entrenamientos: [{ fecha: "2027-01-05", cubreFecha: "2027-01-05", nombre: "Pierna" }],
  motivos: [{ fecha: "2027-01-07", motivo: "viaje", detalle: null }],
};
const { motivos, ...comun } = historial;
const progreso: Progreso = {
  ...comun,
  ejercicios: [
    {
      ...prensa,
      sesiones: [
        {
          fecha: "2027-01-05",
          orden: 1,
          objetivo: { series: 3, repsMin: 8, repsMax: 12 },
          series: [{ pesoKg: 80, repeticiones: 10 }],
        },
      ],
    },
  ],
  mediciones: [{ fecha: "2027-01-05", pesoKg: 70, cinturaCm: null, pechoCm: null, brazoCm: null, musloCm: null }],
};
const ajustes: Ajustes = {
  usuarioId: "ana",
  hoy: hoy.fecha,
  leidoEn: 100,
  semana: [{ diaSemana: 1, nombre: "Pierna", esDescanso: false, ejercicios: [] }],
  catalogo: [
    { ...prensa, nota: "", archivado: false, esEjemplo: false, ultimo: { pesoKg: 80 } },
  ],
  sinRutina: false,
  esEjemplo: false,
  desde: hoy.fecha,
  agua: AGUA_INICIAL,
  avisos: { ajustes: AVISOS_INICIALES, activo: true, clave: "publica" },
};
const copias = { historial, progreso, ajustes };
const nada = { envios: [], enCurso: null, cuaderno: null, copias: SIN_COPIAS };

function copiarTodo(usuarioId: string) {
  copiarEnvios(usuarioId, [envio]);
  copiarEnCurso(usuarioId, enCurso);
  copiarCuaderno(usuarioId, cuaderno);
  copiarLectura(usuarioId, { lectura: "historial", datos: historial });
  copiarLectura(usuarioId, { lectura: "progreso", datos: progreso });
  copiarLectura(usuarioId, { lectura: "ajustes", datos: ajustes });
}

let guardado: ReturnType<typeof almacen>;
beforeEach(() => {
  guardado = almacen();
  vi.stubGlobal("localStorage", guardado);
});
afterEach(() => vi.unstubAllGlobals());

describe("la copia en el navegador", () => {
  test("devuelve lo que se copió, y cada cuenta ve solo lo suyo", () => {
    copiarTodo("ana");
    expect(recordar("ana")).toEqual({ envios: [envio], enCurso, cuaderno, copias });
    expect(recordar("beto")).toEqual(nada);
  });

  test("al cerrar la sesión solo queda lo que falta por enviar", () => {
    copiarTodo("ana");
    recordarCuenta("ana");
    expect(ultimaCuenta()).toBe("ana");
    olvidar("ana");
    expect(recordar("ana")).toEqual({ ...nada, envios: [envio] });
    expect(ultimaCuenta()).toBeNull();
  });

  test("no deja nada cuando ya no hace falta", () => {
    copiarEnvios("ana", [envio]);
    copiarEnCurso("ana", enCurso);
    copiarCuaderno("ana", cuaderno);
    copiarEnvios("ana", []);
    copiarEnCurso("ana", null);
    copiarCuaderno("ana", null); // ya no tienes rutina
    expect(guardado.datos.size).toBe(0);
  });

  test("lo que quedó a medias o de una versión con otra forma no se usa", () => {
    copiarTodo("ana");
    for (const [clave, valor] of guardado.datos) {
      guardado.datos.set(clave, valor.replace(/"formato":\d/, '"formato":0'));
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
    expect(() => copiarLectura("ana", { lectura: "historial", datos: historial })).not.toThrow();
    expect(recordar("ana")).toEqual(nada);
  });

  test("si no cabe todo, se queda lo que hace falta para entrenar", () => {
    const largo = (valor: object) => JSON.stringify(valor).length;
    const paraEntrenar = largo([envio]) + largo({ formato: FORMATO, enCurso }) + largo({ formato: FORMATO, cuaderno });
    guardado = almacen(paraEntrenar);
    vi.stubGlobal("localStorage", guardado);
    copiarLectura("ana", { lectura: "historial", datos: historial });
    copiarLectura("ana", { lectura: "progreso", datos: progreso });
    expect(recordar("ana").copias).toEqual({ ...copias, ajustes: null });
    copiarTodo("ana");
    expect(recordar("ana")).toEqual({ envios: [envio], enCurso, cuaderno, copias: SIN_COPIAS });
  });
});

// Una versión nueva de la app se encuentra con lo que copió la anterior. Si esta prueba falla es que cambió la
// forma de lo que se copia: súbele uno a FORMATO y actualiza la lista.
const forma = (cosa: object) => Object.keys(cosa).sort().join(" ");

test("lo que se copia tiene la forma del formato 2", () => {
  expect(FORMATO).toBe(2);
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

// Igual, pero con FORMATO_COPIAS
test("las copias de las demás pestañas tienen la forma del formato 1", () => {
  expect(FORMATO_COPIAS).toBe(1);
  expect(forma(historial)).toBe("entrenamientos esEjemplo hoy leidoEn motivos rutinas usuarioId");
  expect(forma(historial.rutinas[0])).toBe("dias vigenteDesde");
  expect(forma(historial.entrenamientos[0])).toBe("cubreFecha fecha nombre");
  expect(forma(motivos[0])).toBe("detalle fecha motivo");
  expect(forma(progreso)).toBe("ejercicios entrenamientos esEjemplo hoy leidoEn mediciones rutinas usuarioId");
  expect(forma(progreso.ejercicios[0])).toBe("grupo id nombre saltoKg sesiones usaPeso");
  expect(forma(progreso.ejercicios[0].sesiones[0])).toBe("fecha objetivo orden series");
  expect(forma(progreso.mediciones[0])).toBe("brazoCm cinturaCm fecha musloCm pechoCm pesoKg");
  expect(forma(ajustes)).toBe("agua avisos catalogo desde esEjemplo hoy leidoEn semana sinRutina usuarioId");
  expect(forma(ajustes.semana[0])).toBe("diaSemana ejercicios esDescanso nombre");
  expect(forma(ajustes.catalogo[0])).toBe("archivado esEjemplo grupo id nombre nota saltoKg ultimo usaPeso");
  expect(forma(ajustes.agua)).toBe("envases metaDescanso metaEntreno");
  expect(forma(ajustes.avisos)).toBe("activo ajustes clave");
  expect(forma(ajustes.avisos.ajustes)).toBe("agua aguaCada aguaDesde aguaHasta entreno entrenoHora");
});

import { describe, expect, test } from "vitest";
import {
  aplicar,
  cambioDe,
  contarSeries,
  DESCANSO,
  empezar,
  posicionActiva,
  precargar,
  reabrir,
  reducir,
  resumir,
  serieAnterior,
  siguientePendiente,
  siguienteSiPospones,
  sustitutosDe,
  type Accion,
  type EjercicioConocido,
  type EjercicioPlaneado,
  type Entrenamiento,
  type Serie,
} from "./entrenamiento";

const serie = (pesoKg: number | null, repeticiones: number, rir: number | null = null): Serie => ({
  pesoKg,
  repeticiones,
  rir,
});

// Cada serie nueva trae otro id, como en el teléfono
let cuantas = 0;
const ahora = "2027-01-12T23:00:00.000Z";
const confirmar = (...datos: Parameters<typeof serie>): Accion => {
  cuantas += 1;
  return { tipo: "confirmar", serie: serie(...datos), id: `serie-${cuantas}`, ahora };
};

function ejercicio(nombre: string, series: number, anteriores: Serie[] = []): EjercicioPlaneado {
  return {
    id: nombre,
    nombre,
    grupo: "cuadriceps",
    series,
    repsMin: 8,
    repsMax: 12,
    usaPeso: true,
    saltoKg: 2.5,
    nota: null,
    anteriores,
  };
}

// Prensa la hiciste antes: 100 kg × 12, 11 y 10. Curl es la primera vez.
const prensa = ejercicio("Prensa", 3, [serie(100, 12, 2), serie(100, 11, 1), serie(100, 10, 1)]);
const pierna = () => empezar("Pierna", [prensa, ejercicio("Curl", 2)], null, ahora);

const hacer = (inicio: Entrenamiento, ...acciones: Accion[]) => acciones.reduce(reducir, inicio);
const hechas = (e: Entrenamiento) => e.ejercicios[e.actual].hechas;
const repsHechas = (e: Entrenamiento) => hechas(e).map((s) => s.repeticiones);
const panel = (e: Entrenamiento) => precargar(e.ejercicios[e.actual], e.corrigiendo);
const seguir: Accion = { tipo: "seguir" };

describe("confirmar y corregir series", () => {
  test("se confirman en orden y no pasan del total", () => {
    const e = hacer(pierna(), ...[12, 11, 10, 9].map((reps) => confirmar(100, reps)));
    expect(repsHechas(e)).toEqual([12, 11, 10]);
    expect(e.actual).toBe(0); // terminar un ejercicio no cambia de pantalla solo
  });

  test("corregir cambia solo esa serie, aunque el ejercicio ya esté completo", () => {
    const completo = hacer(pierna(), ...[12, 11, 10].map((reps) => confirmar(100, reps)));
    const corregido = hacer(completo, { tipo: "corregir", posicion: 1 }, confirmar(95, 8, 3));
    expect(repsHechas(corregido)).toEqual([12, 8, 10]);
    expect(corregido.corrigiendo).toBeNull();
  });

  test("la serie que toca es la que corriges o, si no, la primera sin hacer", () => {
    const e = hacer(pierna(), confirmar(100, 12), confirmar(100, 11));
    expect(posicionActiva(e)).toBe(2);
    expect(posicionActiva(reducir(e, { tipo: "corregir", posicion: 0 }))).toBe(0);
  });

  test("no se puede corregir una serie que no has hecho", () => {
    const e = pierna();
    expect(reducir(e, { tipo: "corregir", posicion: 0 })).toBe(e);
  });

  test("seguir pasa al primer ejercicio sin terminar", () => {
    const prensaHecha = hacer(pierna(), ...[12, 11, 10].map((reps) => confirmar(100, reps)));
    const enCurl = reducir(prensaHecha, seguir);
    expect(enCurl.actual).toBe(1);
    expect(hacer(prensaHecha, { tipo: "corregir", posicion: 0 }, seguir)).toEqual(enCurl);

    const todo = hacer(enCurl, confirmar(20, 10), confirmar(20, 9));
    expect(siguientePendiente(todo)).toBe(-1);
    expect(contarSeries(todo)).toEqual({ hechas: 5, total: 5 });
  });

  test("el estado anterior no se modifica: se devuelve uno nuevo", () => {
    const antes = pierna();
    const despues = reducir(antes, confirmar(100, 12));
    expect(antes.ejercicios[0].hechas).toEqual([]);
    expect(despues.ejercicios[1]).toBe(antes.ejercicios[1]); // lo que no cambió se comparte
  });
});

describe("el descanso entre series", () => {
  const inicio = Date.parse(ahora);
  const otras = (cuantas: number) => Array.from({ length: cuantas }, () => confirmar(100, 10));
  const alargar = (segundos: number, pasaron: number): Accion => {
    return { tipo: "alargar", ms: segundos * 1000, ahora: inicio + pasaron * 1000 };
  };

  test("empieza con cada serie nueva", () => {
    expect(pierna().descanso).toBeNull();
    const e = reducir(pierna(), confirmar(100, 12));
    expect(e.descanso).toEqual({ hasta: inicio + DESCANSO, total: DESCANSO });
    // También entre un ejercicio y otro
    expect(hacer(pierna(), ...otras(3)).descanso).not.toBeNull();
  });

  test("después de la última serie no hay", () => {
    const todo = hacer(pierna(), ...otras(3), seguir, ...otras(2));
    expect(contarSeries(todo)).toEqual({ hechas: 5, total: 5 });
    expect(todo.descanso).toBeNull();
  });

  test("se puede alargar y acortar", () => {
    const e = reducir(pierna(), confirmar(100, 12));
    expect(reducir(e, alargar(15, 10)).descanso).toEqual({ hasta: inicio + DESCANSO + 15_000, total: DESCANSO + 5000 });
    expect(reducir(e, alargar(-15, 10)).descanso).toEqual({ hasta: inicio + DESCANSO - 15_000, total: DESCANSO });
    // Nunca queda en cero: así termina solo, como siempre
    const alFinal = DESCANSO / 1000 - 10;
    expect(reducir(e, alargar(-15, alFinal)).descanso).toEqual({ hasta: inicio + DESCANSO - 9000, total: DESCANSO });
    expect(reducir(pierna(), alargar(15, 0))).toEqual(pierna());
  });

  test("al terminar sigues en el mismo ejercicio, o pasas al que falta si ya lo acabaste", () => {
    const enPrensa = hacer(pierna(), ...otras(2), seguir);
    expect(enPrensa).toMatchObject({ actual: 0, descanso: null });
    expect(hacer(pierna(), ...otras(3), seguir)).toMatchObject({ actual: 1, descanso: null });
  });

  test("corregir una serie lo termina, y guardarla no empieza otro", () => {
    const corrigiendo = hacer(pierna(), ...otras(1), { tipo: "corregir", posicion: 0 });
    expect(corrigiendo.descanso).toBeNull();
    expect(reducir(corrigiendo, confirmar(95, 8)).descanso).toBeNull();
  });

  test("dejar el ejercicio para después o anotar algo no lo interrumpe", () => {
    const e = reducir(pierna(), confirmar(100, 12));
    for (const accion of [{ tipo: "posponer" }, { tipo: "anotar", hoy: "Rodilla" }] satisfies Accion[]) {
      expect(reducir(e, accion).descanso).toBe(e.descanso);
    }
    expect(reducir(e, { tipo: "terminar", ahora }).descanso).toBeNull();
  });
});

describe("lo que se guarda en la base", () => {
  const conDos = () => hacer(pierna(), confirmar(100, 12), confirmar(100, 11));

  test("al corregir sigue siendo la misma serie, a la misma hora", () => {
    const antes = conDos();
    const corrigiendo = reducir(antes, { tipo: "corregir", posicion: 0 });
    const cambio = cambioDe(corrigiendo, { tipo: "confirmar", serie: serie(95, 9), id: "otro", ahora: "mucho después" });
    const { id, confirmadaEn } = hechas(antes)[0];
    expect(cambio).toEqual({ tipo: "serie", ejercicioId: "Prensa", serie: { ...serie(95, 9), id, confirmadaEn } });
  });

  test("quitar borra la que corriges y las demás conservan su orden", () => {
    const antes = hacer(conDos(), confirmar(100, 10), { tipo: "corregir", posicion: 1 });
    expect(cambioDe(antes, { tipo: "quitar" })).toEqual({ tipo: "quitar", serieId: hechas(antes)[1].id });
    const despues = reducir(antes, { tipo: "quitar" });
    expect(repsHechas(despues)).toEqual([12, 10]);
    expect(despues.corrigiendo).toBeNull();
  });

  test("al quitar la única que había, el día deja de estar terminado", () => {
    const terminado = reducir(conDos(), { tipo: "terminar", ahora });
    const [primera, segunda] = hechas(terminado);
    const conUna = aplicar(terminado, { tipo: "quitar", serieId: primera.id });
    expect(conUna.terminadoEn).toBe(ahora);
    expect(aplicar(conUna, { tipo: "quitar", serieId: segunda.id }).terminadoEn).toBeNull();
  });

  test("sin corregir ninguna, quitar no hace nada", () => {
    const e = conDos();
    expect(cambioDe(e, { tipo: "quitar" })).toBeNull();
    expect(reducir(e, { tipo: "quitar" })).toBe(e);
  });

  test("terminar se puede deshacer", () => {
    const terminado = reducir(conDos(), { tipo: "terminar", ahora });
    expect(terminado.terminadoEn).toBe(ahora);
    expect(reducir(terminado, { tipo: "retomar" }).terminadoEn).toBeNull();
  });

  test("moverse por la pantalla no cambia nada en la base", () => {
    const e = conDos();
    expect(cambioDe(e, { tipo: "corregir", posicion: 0 })).toBeNull();
    expect(cambioDe(e, seguir)).toBeNull();
    expect(cambioDe(e, { tipo: "alargar", ms: 15_000, ahora: 0 })).toBeNull();
    expect(cambioDe(hacer(e, confirmar(100, 10)), confirmar(100, 9))).toBeNull(); // ya estaban las tres
  });

  test("hacer dos veces el mismo cambio da lo mismo que hacerlo una", () => {
    const e = conDos();
    const corrigiendo = reducir(e, { tipo: "corregir", posicion: 0 });
    const cambios = [cambioDe(e, confirmar(90, 8)), cambioDe(corrigiendo, confirmar(95, 9)), cambioDe(corrigiendo, { tipo: "quitar" })];
    for (const cambio of cambios) {
      const una = aplicar(e, cambio!);
      expect(una).not.toEqual(e);
      expect(aplicar(una, cambio!)).toEqual(una);
    }
  });
});

// Prensa, Curl, Hack y Gemelos, de 3 series cada uno. "conocido" es uno del catálogo que hoy no toca.
const cuatro = () => empezar("Pierna", ["Prensa", "Curl", "Hack", "Gemelos"].map((n) => ejercicio(n, 3)), null, ahora);
const conocido = (nombre: string, parte: Partial<EjercicioConocido> = {}): EjercicioConocido => {
  return { id: nombre, nombre, grupo: "cuadriceps", usaPeso: true, saltoKg: 5, nota: null, anteriores: [], ...parte };
};
const series = (cuantas: number) => Array.from({ length: cuantas }, () => confirmar(100, 10));
const cambiarPor = (nombre: string): Accion => ({ tipo: "cambiar", por: conocido(nombre) });
const enPantalla = (e: Entrenamiento) => e.ejercicios[e.actual].nombre;
// "Prensa 2/3": dos hechas de tres
const lista = (e: Entrenamiento) => e.ejercicios.map(({ nombre, hechas, series }) => `${nombre} ${hechas.length}/${series}`);

describe("hacer otro ejercicio en su lugar", () => {
  test("sin series, lo reemplaza con sus mismas series y repeticiones", () => {
    const e = reducir(cuatro(), cambiarPor("Sentadilla"));
    expect(lista(e)).toEqual(["Sentadilla 0/3", "Curl 0/3", "Hack 0/3", "Gemelos 0/3"]);
    expect(e.ejercicios[0]).toMatchObject({ repsMin: 8, repsMax: 12, saltoKg: 5, sustituyeA: { id: "Prensa", nombre: "Prensa" } });
    expect(enPantalla(e)).toBe("Sentadilla");
  });

  test("a medias, cada uno se queda con sus series", () => {
    const e = hacer(cuatro(), ...series(2), cambiarPor("Sentadilla"));
    expect(lista(e)).toEqual(["Prensa 2/2", "Sentadilla 0/1", "Curl 0/3", "Hack 0/3", "Gemelos 0/3"]);
    expect(enPantalla(e)).toBe("Sentadilla");
    expect(contarSeries(e)).toEqual({ hechas: 2, total: 12 }); // el total no cambia
  });

  test("puedes volver al de tu rutina, con las series que ya le hiciste", () => {
    const sinNada = hacer(cuatro(), cambiarPor("Sentadilla"), cambiarPor("Prensa"));
    expect(sinNada.ejercicios).toMatchObject(cuatro().ejercicios.map(({ id }) => ({ id, series: 3, sustituyeA: null })));

    const otraVez = hacer(cuatro(), ...series(1), cambiarPor("Sentadilla"), ...series(1), cambiarPor("Prensa"));
    expect(lista(otraVez).slice(0, 3)).toEqual(["Sentadilla 1/1", "Prensa 1/2", "Curl 0/3"]);
    expect(lista(hacer(cuatro(), ...series(1), cambiarPor("Sentadilla"), cambiarPor("Prensa")))[0]).toBe("Prensa 1/3");
  });

  test("al cambiar dos veces, sustituye al de la rutina y no al intermedio", () => {
    const e = hacer(cuatro(), cambiarPor("Sentadilla"), cambiarPor("Zancada"));
    expect(e.ejercicios[0]).toMatchObject({ nombre: "Zancada", sustituyeA: { nombre: "Prensa" } });
    expect(e.ejercicios).toHaveLength(4);
  });

  test("uno terminado no se cambia", () => {
    const e = hacer(cuatro(), ...series(3));
    expect(reducir(e, cambiarPor("Sentadilla"))).toBe(e);
  });

  test("la nota de hoy pasa al nuevo solo si el otro desaparece", () => {
    const anotar: Accion = { tipo: "anotar", hoy: "Está dañada" };
    const notas = (e: Entrenamiento) => e.ejercicios.slice(0, 2).map(({ notaDeHoy }) => notaDeHoy);
    expect(notas(hacer(cuatro(), anotar, cambiarPor("Sentadilla")))).toEqual(["Está dañada", null]);
    expect(notas(hacer(cuatro(), ...series(1), anotar, cambiarPor("Sentadilla")))).toEqual(["Está dañada", null]);
  });

  test("se ofrecen los del mismo músculo que no estén ya en el día, primero los que has hecho", () => {
    const catalogo = [
      conocido("Prensa"),
      conocido("Hack"),
      conocido("Zancada"),
      conocido("Búlgara"),
      conocido("Sentadilla", { anteriores: [serie(80, 8)] }),
      conocido("Dominadas", { grupo: "espalda" }),
    ];
    const nombres = (e: Entrenamiento) => sustitutosDe(e, catalogo).map(({ nombre }) => nombre);
    expect(nombres(cuatro())).toEqual(["Sentadilla", "Búlgara", "Zancada"]);
    // El de la rutina va primero, tenga series o no
    expect(nombres(reducir(cuatro(), cambiarPor("Zancada")))).toEqual(["Prensa", "Sentadilla", "Búlgara"]);
    expect(nombres(hacer(cuatro(), ...series(1), cambiarPor("Zancada")))).toEqual(["Prensa", "Sentadilla", "Búlgara"]);
    // En el siguiente ya no se ofrece Zancada, que la harás después; Prensa quedó libre
    const enCurl = hacer(cuatro(), cambiarPor("Zancada"), { tipo: "posponer" });
    expect([enPantalla(enCurl), ...nombres(enCurl)]).toEqual(["Curl", "Sentadilla", "Búlgara", "Prensa"]);
  });
});

describe("dejar un ejercicio para después", () => {
  const posponer: Accion = { tipo: "posponer" };

  test("sigue el que venía, y al terminarlo vuelves", () => {
    const e = reducir(cuatro(), posponer);
    expect([enPantalla(e), e.despues]).toEqual(["Curl", ["Prensa"]]);
    expect(lista(e)).toEqual(["Curl 0/3", "Prensa 0/3", "Hack 0/3", "Gemelos 0/3"]);
    const vuelta = hacer(e, ...series(3), seguir);
    expect([enPantalla(vuelta), vuelta.despues]).toEqual(["Prensa", []]);
    expect(lista(vuelta)).toEqual(lista(hacer(e, ...series(3)))); // volver no cambia el orden
  });

  test("puedes dejar varios, y vuelves al primero", () => {
    const e = hacer(cuatro(), posponer, posponer);
    expect([enPantalla(e), e.despues]).toEqual(["Hack", ["Prensa", "Curl"]]);
    expect(lista(e)).toEqual(["Hack 0/3", "Prensa 0/3", "Curl 0/3", "Gemelos 0/3"]);
    expect(enPantalla(hacer(e, ...series(3), seguir))).toBe("Prensa");
  });

  test("puedes volver antes de terminar el que estás haciendo, que queda detrás", () => {
    const e = hacer(cuatro(), posponer, ...series(1), { tipo: "volver", id: "Prensa" });
    expect([enPantalla(e), e.despues]).toEqual(["Prensa", []]);
    expect(lista(e)).toEqual(["Prensa 0/3", "Curl 1/3", "Hack 0/3", "Gemelos 0/3"]);
    const dos = hacer(cuatro(), posponer, posponer, { tipo: "volver", id: "Prensa" });
    expect([lista(dos), dos.despues]).toEqual([["Prensa 0/3", "Hack 0/3", "Curl 0/3", "Gemelos 0/3"], ["Curl"]]);
  });

  test("si solo quedan los que dejaste, van dando la vuelta", () => {
    const quedan = hacer(cuatro(), posponer, posponer, ...series(3), seguir);
    expect(enPantalla(quedan)).toBe("Prensa");
    const enGemelos = reducir(quedan, posponer);
    expect([enPantalla(enGemelos), enGemelos.despues]).toEqual(["Gemelos", ["Curl", "Prensa"]]);
    const enCurl = reducir(enGemelos, posponer);
    expect([enPantalla(enCurl), enCurl.despues]).toEqual(["Curl", ["Prensa", "Gemelos"]]);
    expect(lista(enCurl)).toEqual(["Hack 3/3", "Curl 0/3", "Prensa 0/3", "Gemelos 0/3"]);
  });

  test("con uno solo pendiente no hay por cuál cambiarlo", () => {
    const uno = empezar("Pierna", [prensa], null, ahora);
    expect(siguienteSiPospones(uno)).toBeUndefined();
    expect(reducir(uno, posponer)).toBe(uno);
  });

  test("volver a uno que ya no está, o que ya terminaste, no hace nada", () => {
    const e = hacer(cuatro(), ...series(3), seguir);
    expect(reducir(e, { tipo: "volver", id: "Prensa" })).toBe(e);
    expect(reducir(e, { tipo: "volver", id: "Zancada" })).toBe(e);
  });
});

describe("las notas", () => {
  const notas = ({ ejercicios: [{ nota, notaDeHoy }] }: Entrenamiento) => ({ nota, notaDeHoy });

  test("cambia solo la que escribiste, y se puede borrar", () => {
    const e = hacer(cuatro(), { tipo: "anotar", siempre: "Asiento en 4" }, { tipo: "anotar", hoy: "Rodilla" });
    expect(notas(e)).toEqual({ nota: "Asiento en 4", notaDeHoy: "Rodilla" });
    expect(notas(reducir(e, { tipo: "anotar", siempre: null }))).toEqual({ nota: null, notaDeHoy: "Rodilla" });
  });

  test("la fija se guarda siempre; la de hoy espera a la primera serie, que lleva el plan", () => {
    const las2: Accion = { tipo: "anotar", siempre: "Asiento en 4", hoy: "Rodilla" };
    const sinSeries = cambioDe(cuatro(), las2);
    expect(sinSeries).toEqual({ tipo: "nota", ejercicioId: "Prensa", siempre: "Asiento en 4" });
    expect(cambioDe(cuatro(), { tipo: "anotar", hoy: "Rodilla" })).toBeNull();
    expect(notas(reducir(cuatro(), las2))).toEqual({ nota: "Asiento en 4", notaDeHoy: "Rodilla" });

    const conUna = hacer(cuatro(), ...series(1));
    expect(cambioDe(conUna, las2)).toEqual({ tipo: "nota", ejercicioId: "Prensa", siempre: "Asiento en 4", hoy: "Rodilla" });
  });
});

describe("el plan de hoy en la base", () => {
  const acciones: Accion[] = [cambiarPor("Sentadilla"), { tipo: "posponer" }];

  test("no se envía hasta que haya una serie, porque va con ella", () => {
    for (const accion of acciones) expect(cambioDe(cuatro(), accion)).toBeNull();
  });

  test("hacer el cambio sobre lo que hay en la base da lo mismo que ves", () => {
    const e = hacer(cuatro(), ...series(1));
    for (const accion of [...acciones, { tipo: "volver", id: "Hack" } satisfies Accion]) {
      const cambio = cambioDe(e, accion)!;
      const enLaBase = aplicar(e, cambio);
      expect(enLaBase.ejercicios).toEqual(reducir(e, accion).ejercicios);
      expect(aplicar(enLaBase, cambio)).toEqual(enLaBase); // y repetirlo no cambia nada
    }
  });

  test("no borra las series que hiciste en otro dispositivo", () => {
    const aqui = hacer(cuatro(), ...series(1));
    const cambio = cambioDe({ ...aqui, actual: 1 }, cambiarPor("Zancada"))!; // Zancada en lugar de Curl
    const alla = hacer({ ...aqui, actual: 1 }, ...series(1)); // allá ya le habías hecho una a Curl
    expect(lista(aplicar(alla, cambio))).toEqual(["Prensa 1/3", "Zancada 0/3", "Hack 0/3", "Gemelos 0/3", "Curl 1/3"]);
    expect(lista(aplicar(aqui, cambio))).toEqual(["Prensa 1/3", "Zancada 0/3", "Hack 0/3", "Gemelos 0/3"]);
  });

  test("si no cambia nada, no se envía", () => {
    const e = hacer(cuatro(), ...series(3));
    for (const accion of acciones) expect(cambioDe(e, accion)).toBeNull(); // ya terminaste ese
  });
});

describe("el resumen", () => {
  test("suma los kilos y cuenta hasta la última serie, no hasta que tocas Terminar", () => {
    const a = (minuto: number, ...datos: Parameters<typeof serie>): Accion => {
      return { ...confirmar(...datos), ahora: `2027-01-12T23:${minuto}:00.000Z` } as Accion;
    };
    const e = hacer(pierna(), a(10, 100, 12), a(14, 102.5, 10), { tipo: "terminar", ahora: "2027-01-13T02:00:00.000Z" });
    expect(resumir(e)).toEqual({ minutos: 14, kg: 2225, series: 2, repeticiones: 22 });
  });

  test("sin peso solo hay repeticiones, y una serie rápida cuenta como un minuto", () => {
    expect(resumir(hacer(pierna(), confirmar(null, 15)))).toEqual({ minutos: 1, kg: 0, series: 1, repeticiones: 15 });
  });

  test("si no se sabe a qué hora empezaste, no inventa los minutos", () => {
    expect(resumir({ ...hacer(pierna(), confirmar(100, 10)), iniciadoEn: null }).minutos).toBeNull();
  });
});

describe("volver a abrir uno guardado", () => {
  test("sigue en el primer ejercicio que falte", () => {
    const e = hacer(pierna(), ...[12, 11, 10].map((reps) => confirmar(100, reps)));
    expect(reabrir(e).actual).toBe(1);
    expect(reabrir(pierna()).actual).toBe(0);
  });

  test("si ya no falta ninguno, en el último", () => {
    const todo = hacer({ ...pierna(), actual: 1 }, confirmar(20, 10), confirmar(20, 9));
    const e = hacer({ ...todo, actual: 0 }, ...[12, 11, 10].map((reps) => confirmar(100, reps)));
    expect(reabrir(e).actual).toBe(1);
  });

  test("si confirmaste de más en otro dispositivo, también cuentan", () => {
    const e = hacer(pierna(), ...[12, 11, 10].map((reps) => confirmar(100, reps)));
    const deMas = aplicar(e, { tipo: "serie", ejercicioId: "Prensa", serie: { ...serie(100, 9), id: "otra", confirmadaEn: ahora } });
    expect(contarSeries(deMas)).toEqual({ hechas: 4, total: 6 });
    expect(siguientePendiente(deMas)).toBe(1);
  });
});

describe("lo que aparece ya escrito", () => {
  test("la misma serie de la última vez, con el RIR vacío", () => {
    expect(panel(pierna())).toEqual(serie(100, 12));
    expect(panel(hacer(pierna(), confirmar(100, 12, 2)))).toEqual(serie(100, 11));
  });

  test("si cambias el peso, repite lo de hoy hasta que vuelvas al anterior", () => {
    const masPeso = hacer(pierna(), confirmar(102.5, 9));
    expect(panel(masPeso)).toEqual(serie(102.5, 9));
    expect(panel(hacer(masPeso, confirmar(100, 11)))).toEqual(serie(100, 10));
  });

  test("la primera vez no propone peso, solo el mínimo de repeticiones", () => {
    const enCurl = { ...pierna(), actual: 1 };
    expect(panel(enCurl)).toEqual(serie(null, 8));
    expect(panel(hacer(enCurl, confirmar(20, 10)))).toEqual(serie(20, 10));
  });

  test("si hoy haces más series que la última vez, guía la última de aquel día", () => {
    expect(serieAnterior(prensa, 4)).toEqual(serie(100, 10, 1));
    expect(serieAnterior(ejercicio("Curl", 2), 0)).toBeUndefined();
  });

  test("al corregir, los valores que guardaste, con su RIR", () => {
    const e = hacer(pierna(), confirmar(95, 7, 3), { tipo: "corregir", posicion: 0 });
    expect(panel(e)).toMatchObject(serie(95, 7, 3));
  });
});

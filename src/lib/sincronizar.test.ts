import { describe, expect, test } from "vitest";
import { COLA_VACIA, crearEnvio, encolar, reducirCola, type Cola } from "./cola";
import {
  cambioDe,
  empezar,
  reducir,
  type Accion,
  type EjercicioConocido,
  type EjercicioPlaneado,
  type Entrenamiento,
} from "./entrenamiento";
import type { Hoy } from "./hoy";
import { abrir, retomar, sincronizar, type EnCurso } from "./sincronizar";

const conocido = (id: string): EjercicioConocido => {
  return { id, nombre: id, grupo: "cuadriceps", usaPeso: true, saltoKg: 2.5, nota: null, anteriores: [] };
};
const ejercicio = (id: string): EjercicioPlaneado => ({ ...conocido(id), series: 3, repsMin: 8, repsMax: 12 });

const hora = (texto: string) => `2027-01-12T${texto}:00.000Z`;
const confirmar = (id: string, repeticiones = 10): Accion => {
  return { tipo: "confirmar", serie: { pesoKg: 100, repeticiones, rir: null }, id, ahora: hora("23:00") };
};
const hacer = (inicio: Entrenamiento, ...acciones: Accion[]) => acciones.reduce(reducir, inicio);

const vacio = empezar("Pierna", [ejercicio("prensa"), ejercicio("curl")], null, hora("22:55"));
const conUna = hacer(vacio, confirmar("a"));
const conDos = hacer(conUna, confirmar("b"));

// Martes 12. Lo que se leyó de la base a la hora 100 del servidor
const martes: Hoy = {
  usuario: { id: "ana", nombre: "Ana" },
  fecha: "2027-01-12",
  leidoEn: 100,
  esEjemplo: false,
  racha: 3,
  mejorRacha: 5,
  semana: [],
  plan: { nombre: "Pierna", ejercicios: vacio.ejercicios },
  sinEjercicios: null,
  falta: null,
  manana: null,
  entrenamiento: null,
  alternativas: [],
};

const guardadoA = (guardadoEn: number): Cola => ({ ...COLA_VACIA, guardadoEn });
const pendiente = (antes: Entrenamiento, accion: Accion) => {
  return encolar(guardadoA(50), crearEnvio(martes, antes, cambioDe(antes, accion)!));
};
const ids = (enCurso: ReturnType<typeof sincronizar>) => {
  return enCurso?.entrenamiento.ejercicios.map(({ hechas }) => hechas.map(({ id }) => id));
};

describe("al llegar datos de la base", () => {
  test("sin nada abierto, retoma lo que estaba guardado", () => {
    expect(sincronizar(null, COLA_VACIA, { ...martes, entrenamiento: conDos })?.entrenamiento).toBe(conDos);
    expect(sincronizar(null, COLA_VACIA, martes)).toBeNull();
  });

  test("lo que hiciste en otro dispositivo aparece aquí", () => {
    const junto = sincronizar({ hoy: martes, entrenamiento: conUna }, guardadoA(50), { ...martes, entrenamiento: conDos });
    expect(ids(junto)).toEqual([["a", "b"], []]);
  });

  test("lo que todavía no llega a la base se conserva encima", () => {
    const cola = pendiente(conUna, confirmar("mía"));
    const abierto = { hoy: martes, entrenamiento: hacer(conUna, confirmar("mía")) };
    expect(ids(sincronizar(abierto, cola, { ...martes, entrenamiento: conDos }))).toEqual([["a", "b", "mía"], []]);
    // Todavía no hay nada en la base: era la primera serie
    const primera = { hoy: martes, entrenamiento: hacer(vacio, confirmar("mía")) };
    expect(ids(sincronizar(primera, pendiente(vacio, confirmar("mía")), martes))).toEqual([["mía"], []]);
  });

  test("una serie que ya se guardó, pero cuya respuesta no llegó, no sale dos veces", () => {
    const cola = pendiente(conUna, confirmar("b"));
    expect(ids(sincronizar({ hoy: martes, entrenamiento: conDos }, cola, { ...martes, entrenamiento: conDos }))).toEqual([["a", "b"], []]);
  });

  test("si se leyó antes de guardar tu último cambio, manda lo de aquí", () => {
    const abierto = { hoy: martes, entrenamiento: conDos };
    const viejo = { ...martes, racha: 9, entrenamiento: conUna };
    expect(sincronizar(abierto, guardadoA(101), viejo)).toEqual({ hoy: viejo, entrenamiento: conDos });
    expect(ids(sincronizar(abierto, guardadoA(100), viejo))).toEqual([["a"], []]);
  });

  test("si quitaste todas las series en otro dispositivo, aquí también se quitan", () => {
    const terminado = hacer(conDos, { tipo: "terminar", ahora: hora("23:10") });
    const junto = sincronizar({ hoy: martes, entrenamiento: terminado }, guardadoA(50), martes);
    expect(ids(junto)).toEqual([[], []]);
    expect(junto?.entrenamiento.terminadoEn).toBeNull();
  });

  test("sigues en el mismo ejercicio y corrigiendo la misma serie", () => {
    const abierto = { hoy: martes, entrenamiento: hacer(conDos, { tipo: "corregir", posicion: 1 }) };
    const sinLaPrimera = hacer(conDos, { tipo: "corregir", posicion: 0 }, { tipo: "quitar" });
    const enCurl = { ...sinLaPrimera, actual: 1 };
    const junto = sincronizar(abierto, guardadoA(50), { ...martes, entrenamiento: enCurl });
    expect(junto?.entrenamiento).toMatchObject({ actual: 0, corrigiendo: 0 });

    const sinEsa = hacer(conDos, { tipo: "corregir", posicion: 1 }, { tipo: "quitar" });
    expect(sincronizar(abierto, guardadoA(50), { ...martes, entrenamiento: sinEsa })?.entrenamiento.corrigiendo).toBeNull();
  });

  test("lo que dejaste para después sigue marcado, salvo que ya lo hayas terminado", () => {
    const abierto = { hoy: martes, entrenamiento: hacer(conUna, { tipo: "posponer" }) };
    const enLaBase = { ...abierto.entrenamiento, despues: [], actual: 1 };
    expect(sincronizar(abierto, guardadoA(50), { ...martes, entrenamiento: enLaBase })?.entrenamiento).toMatchObject({
      actual: 0,
      despues: ["prensa"],
    });

    const terminada = hacer(enLaBase, ...["b", "c"].map((id) => confirmar(id)));
    const junto = sincronizar(abierto, guardadoA(50), { ...martes, entrenamiento: { ...terminada, despues: [] } });
    expect(junto?.entrenamiento.despues).toEqual([]);
  });

  test("sigues descansando, salvo que en otro dispositivo hayas terminado", () => {
    const abierto = { hoy: martes, entrenamiento: conUna };
    const enLaBase = (entrenamiento: Entrenamiento) => ({ ...martes, entrenamiento: { ...entrenamiento, descanso: null } });
    expect(sincronizar(abierto, guardadoA(50), enLaBase(conUna))?.entrenamiento.descanso).toEqual(conUna.descanso);
    const todo = hacer(conUna, confirmar("b"), confirmar("c"), { tipo: "seguir" }, ...["d", "e", "f"].map((id) => confirmar(id)));
    expect(sincronizar(abierto, guardadoA(50), enLaBase(todo))?.entrenamiento.descanso).toBeNull();
  });

  test("un cambio de ejercicio que no ha llegado se hace encima de lo que hay", () => {
    const cambiar: Accion = { tipo: "cambiar", por: conocido("hack") };
    const abierto = { hoy: martes, entrenamiento: hacer(conUna, cambiar) };
    const junto = sincronizar(abierto, pendiente(conUna, cambiar), { ...martes, entrenamiento: conDos })!;
    expect(junto.entrenamiento.ejercicios.map(({ id, hechas }) => [id, hechas.length])).toEqual([
      ["prensa", 2],
      ["hack", 0],
      ["curl", 0],
    ]);
    expect(junto.entrenamiento.actual).toBe(1);
  });
});

describe("al tocar Empezar entrenamiento", () => {
  const ahora = hora("23:30");
  const nombres = (enCurso: EnCurso | null) => enCurso?.entrenamiento.ejercicios.map(({ nombre }) => nombre);

  test("abre lo que toca hoy, o la falta que recuperas", () => {
    expect(abrir(null, COLA_VACIA, martes, ahora)?.entrenamiento).toMatchObject({ recupera: null, iniciadoEn: ahora });
    const falta = { nombre: "Brazo", ejercicios: [ejercicio("martillo")], fecha: "2027-01-11" };
    const descanso: Hoy = { ...martes, plan: null, falta };
    expect(abrir(null, COLA_VACIA, descanso, ahora)?.entrenamiento).toMatchObject({
      nombre: "Brazo",
      recupera: "2027-01-11",
    });
    expect(abrir(null, COLA_VACIA, { ...martes, plan: null }, ahora)).toBeNull();
  });

  test("si ya llevas series, sigues con ese", () => {
    const abierto = { hoy: martes, entrenamiento: conUna };
    expect(abrir(abierto, COLA_VACIA, martes, ahora)).toBe(abierto);
  });

  test("sin series ni cambios empieza de nuevo, con la rutina como esté ahora", () => {
    const abierto = { hoy: martes, entrenamiento: vacio };
    const editada = { ...martes, plan: { nombre: "Pierna", ejercicios: [ejercicio("curl")] } };
    expect(nombres(abrir(abierto, COLA_VACIA, editada, ahora))).toEqual(["curl"]);
  });

  test("sin series, conserva lo que ya habías cambiado y cuenta desde ahora", () => {
    const cambios: Accion[] = [
      { tipo: "cambiar", por: conocido("hack") },
      { tipo: "posponer" },
      { tipo: "anotar", hoy: "Rodilla" },
    ];
    for (const cambio of cambios) {
      const entrenamiento = hacer(vacio, cambio);
      const abierto = abrir({ hoy: martes, entrenamiento }, COLA_VACIA, martes, ahora);
      expect(abierto?.entrenamiento).toEqual({ ...entrenamiento, iniciadoEn: ahora });
    }
  });

  test("lo que falta por enviar de hoy sale puesto", () => {
    const anotar: Accion = { tipo: "anotar", siempre: "Asiento en 4" };
    const abierto = abrir(null, pendiente(vacio, anotar), martes, ahora);
    expect(abierto?.entrenamiento.ejercicios[0].nota).toBe("Asiento en 4");
  });
});

describe("al volver a abrir la app", () => {
  const enCurso = { hoy: martes, entrenamiento: conDos }; // la última serie, a las 23:00 UTC
  const alRato = Date.parse(hora("23:20"));
  const alDiaSiguiente = Date.parse("2027-01-13T14:00:00Z");

  test("sigue donde ibas si fue hace poco", () => {
    expect(retomar({ enCurso, envios: [] }, alRato)).toBe(enCurso);
    expect(retomar({ enCurso, envios: [] }, alDiaSiguiente)).toBeNull();
    expect(retomar({ enCurso: null, envios: [] }, alRato)).toBeNull();
  });

  test("si quedaron series sin enviar no lo suelta, aunque haya pasado un día", () => {
    const { envios } = pendiente(conUna, confirmar("b"));
    expect(retomar({ enCurso, envios }, alDiaSiguiente)).toBe(enCurso);
  });
});

test("si la base tiene otro entrenamiento, sin el ejercicio que veías, queda ese", () => {
  // Quitaste aquí todas las series, y con el otro dispositivo cambiaste la rutina y empezaste de nuevo
  const otro = empezar("Brazo", [ejercicio("martillo")], null, hora("23:30"));
  const junto = sincronizar({ hoy: martes, entrenamiento: vacio }, guardadoA(50), { ...martes, entrenamiento: otro });
  expect(junto?.entrenamiento).toBe(otro);
});

describe("al día siguiente", () => {
  const abierto = { hoy: martes, entrenamiento: conDos };
  const miercoles = (texto: string) => ({ ...martes, fecha: "2027-01-13", leidoEn: Date.parse(texto) });

  test("si pasaste de medianoche entrenando, sigue abierto", () => {
    // La última serie fue a las 23:00 UTC
    expect(sincronizar(abierto, COLA_VACIA, miercoles("2027-01-13T02:59:00Z"))).toBe(abierto);
  });

  test("si te fuiste sin terminar, ya no", () => {
    expect(sincronizar(abierto, COLA_VACIA, miercoles("2027-01-13T03:01:00Z"))).toBeNull();
    // Sin señal, lo que se sabe del miércoles se leyó el martes: lo que cuenta es la hora de ahora.
    const leidoAyer = { ...martes, fecha: "2027-01-13" };
    expect(sincronizar(abierto, COLA_VACIA, leidoAyer)).toBe(abierto);
    expect(sincronizar(abierto, COLA_VACIA, leidoAyer, Date.parse("2027-01-13T14:00:00Z"))).toBeNull();
  });

  test("el de hoy reemplaza al de ayer", () => {
    const deHoy = { ...miercoles("2027-01-13T01:00:00Z"), entrenamiento: conUna };
    expect(sincronizar(abierto, COLA_VACIA, deHoy)?.entrenamiento).toBe(conUna);
  });
});

test("un fallo no borra nada: la serie sigue ahí aunque lleguen datos nuevos", () => {
  const cola = reducirCola(pendiente(conUna, confirmar("b")), { tipo: "fallo", fallo: "conexion" });
  expect(ids(sincronizar({ hoy: martes, entrenamiento: conDos }, cola, { ...martes, entrenamiento: conUna }))).toEqual([["a", "b"], []]);
});

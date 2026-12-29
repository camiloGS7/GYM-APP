import { describe, expect, test } from "vitest";
import { AGUA_INICIAL, type Toma } from "./agua";
import { COLA_VACIA, crearEnvio, encolar, type Cola } from "./cola";
import {
  anotar,
  armarHoy,
  marcasAntesDe,
  pasarPagina,
  recibir,
  ultimaVezDe,
  type Cuaderno,
  type EjercicioAnotado,
} from "./cuaderno";
import { cambioDe, empezar, reducir, type Accion, type Entrenamiento, type Serie } from "./entrenamiento";
import { conEntrenamiento } from "./hoy";

// En enero de 2027 el lunes cae 4, 11 y 18. Se descansa miércoles y domingo, y el sábado no tiene ejercicios.
const enero = (dia: number) => `2027-01-${String(dia).padStart(2, "0")}`;
const SEMANA = ["Pierna", "Brazo", "Descanso", "Pierna", "Brazo", "Cardio", "Descanso"];
const EJERCICIO: Record<string, string> = { Pierna: "prensa", Brazo: "curl" };
const dias = SEMANA.map((nombre, i) => {
  return { id: `${i}`, diaSemana: i + 1, nombre, esDescanso: nombre === "Descanso", ejercicios: EJERCICIO[nombre] ? 1 : 0 };
});
const planes = Object.fromEntries(
  dias.map(({ id, nombre }) => {
    const ejercicioId = EJERCICIO[nombre];
    return [id, ejercicioId ? [{ ejercicioId, series: 2, repsMin: 8, repsMax: 12 }] : []];
  }),
);

const serie = (pesoKg: number): Serie => ({ pesoKg, repeticiones: 10, rir: null });
const vez = (dia: number, pesoKg: number) => ({ fecha: enero(dia), series: [serie(pesoKg)] });
const ejercicio = (id: string, veces: EjercicioAnotado["veces"], archivado = false): EjercicioAnotado => {
  return { id, nombre: id, grupo: "cuadriceps", usaPeso: true, saltoKg: 2.5, nota: null, archivado, veces };
};
const toma = (id: string): Toma => ({ id, ml: 200, tomadaEn: "2027-01-12T15:00:00.000Z" });

// Martes 12. El lunes hiciste Pierna, y no faltaste ningún día de la semana pasada: la racha va en 5.
const martes: Cuaderno = {
  usuario: { id: "ana", nombre: "Ana" },
  hoy: enero(12),
  leidoEn: 100,
  esEjemplo: false,
  rutinas: [{ vigenteDesde: enero(4), dias }],
  planes,
  entrenamientos: [11, 8, 7, 5, 4].map((dia) => ({ fecha: enero(dia), cubreFecha: enero(dia) })),
  catalogo: [
    ejercicio("prensa", [vez(11, 100), vez(7, 95)]),
    ejercicio("curl", [vez(8, 20), vez(5, 17.5)]),
    ejercicio("hack", []),
    ejercicio("zancada", [], true),
  ],
  entrenamiento: null,
  agua: { tomas: [toma("a")], ajustes: AGUA_INICIAL },
};

const hacer = (inicio: Entrenamiento, ...acciones: Accion[]) => acciones.reduce(reducir, inicio);
const confirmar = (id: string, pesoKg: number): Accion => {
  return { tipo: "confirmar", serie: serie(pesoKg), id, ahora: "2027-01-12T23:00:00.000Z" };
};
const sinSeries = empezar("Brazo", armarHoy(martes).plan!.ejercicios, null, null);
const brazo = hacer(sinSeries, confirmar("x", 22.5));
const curl = (cuaderno: Cuaderno) => cuaderno.catalogo.find(({ id }) => id === "curl")!;

describe("qué toca, sin preguntarle a la base", () => {
  test("el plan de hoy, con lo que hiciste la última vez, y el de mañana", () => {
    const hoy = armarHoy(martes);
    expect(hoy).toMatchObject({ fecha: enero(12), racha: 5, plan: { nombre: "Brazo" }, falta: null, manana: null });
    expect(hoy.plan?.ejercicios).toMatchObject([{ id: "curl", series: 2, anteriores: [serie(20)] }]);
    expect(armarHoy({ ...martes, hoy: enero(13) }).manana).toMatchObject({ nombre: "Pierna" });
  });

  test("lo que ya hiciste hoy no es la última vez: esa es la de antes", () => {
    const conHoy = { ...martes, catalogo: [ejercicio("curl", [vez(12, 30), vez(8, 20)])] };
    expect(armarHoy(conHoy).plan?.ejercicios[0].anteriores).toEqual([serie(20)]);
  });

  test("un descanso, la falta que puedes recuperar en él y un día sin ejercicios", () => {
    const falta = { nombre: "Brazo", fecha: enero(12), ejercicios: [{ id: "curl" }] };
    expect(armarHoy({ ...martes, hoy: enero(13) })).toMatchObject({ plan: null, falta });
    expect(armarHoy({ ...martes, hoy: enero(16) })).toMatchObject({ plan: null, sinEjercicios: "Cardio" });
  });

  test("para cambiar un ejercicio se ofrecen todos menos los archivados", () => {
    expect(armarHoy(martes).alternativas.map(({ id }) => id)).toEqual(["prensa", "curl", "hack"]);
  });

  test("lo que entrenaste hoy va aparte, y al juntarlo cuenta una sola vez", () => {
    const hoy = armarHoy(anotar(martes, enero(12), brazo));
    expect(hoy).toMatchObject({ racha: 5, plan: { nombre: "Brazo" }, entrenamiento: { nombre: "Brazo" } });
    expect(conEntrenamiento(hoy, hoy.entrenamiento).racha).toBe(6);
  });
});

describe("mañana, si no hay señal", () => {
  const miercoles = pasarPagina(anotar(martes, enero(12), brazo), enero(13));

  test("lo de ayer ya cuenta y sirve de guía", () => {
    expect(armarHoy(miercoles)).toMatchObject({ fecha: enero(13), racha: 6, falta: null, entrenamiento: null });
    expect(armarHoy({ ...miercoles, hoy: enero(15) }).plan?.ejercicios[0].anteriores).toEqual([serie(22.5)]);
  });

  test("el agua empieza en cero, con las mismas metas", () => {
    expect(miercoles.agua).toEqual({ tomas: [], ajustes: AGUA_INICIAL });
  });

  test("si el reloj del teléfono está atrasado, manda el día del servidor", () => {
    expect(pasarPagina(martes, enero(11))).toBe(martes);
    expect(pasarPagina(martes, enero(12))).toBe(martes);
  });
});

describe("lo que anotas de un día", () => {
  test("queda como la vez más reciente, y solo se guardan dos", () => {
    expect(curl(anotar(martes, enero(12), brazo)).veces).toEqual([vez(12, 22.5), vez(8, 20)]);
  });

  test("repetirlo da lo mismo que hacerlo una vez", () => {
    const una = anotar(martes, enero(12), brazo);
    expect(anotar(una, enero(12), brazo)).toEqual(una);
  });

  test("si quitas todas las series, queda como si no hubieras entrenado", () => {
    const cuaderno = anotar(anotar(martes, enero(12), brazo), enero(12), sinSeries);
    expect(cuaderno).toMatchObject({ entrenamientos: martes.entrenamientos, entrenamiento: null });
    expect(curl(cuaderno).veces).toEqual([vez(8, 20)]);
  });

  test("al recuperar una falta, cumple el día que faltaste", () => {
    const anotado = anotar({ ...martes, hoy: enero(13) }, enero(13), { ...brazo, recupera: enero(12) });
    expect(anotado.entrenamientos[0]).toMatchObject({ fecha: enero(13), cubreFecha: enero(12) });
  });

  test("la nota fija que cambies entrenando queda; antes de la primera serie, manda la de la base", () => {
    const cambiar: Accion = { tipo: "anotar", siempre: "Barra Z" };
    expect(curl(anotar(martes, enero(12), reducir(brazo, cambiar))).nota).toBe("Barra Z");
    expect(curl(anotar(martes, enero(12), reducir(sinSeries, cambiar))).nota).toBeNull();
  });
});

describe("tus mejores marcas", () => {
  const conMejor = (mejor: number | null, veces = [vez(8, 20), vez(5, 17.5)]): Cuaderno => {
    return { ...martes, catalogo: [{ ...ejercicio("curl", veces), mejor }] };
  };
  const marca = (cuaderno: Cuaderno, fecha = enero(12)) => marcasAntesDe(cuaderno, fecha).get("curl");

  test("juntan las últimas veces con la mejor de antes", () => {
    expect(marca(conMejor(25))).toBe(25);
    expect(marca(conMejor(15))).toBe(20);
    expect(marca(conMejor(null))).toBe(20);
    expect(marca(conMejor(null, []))).toBeUndefined(); // nunca lo has hecho
  });

  test("lo de hoy no cuenta, porque es lo que se compara", () => {
    const conHoy = anotar(conMejor(15), enero(12), brazo);
    expect(marca(conHoy)).toBe(20);
    expect(marca(pasarPagina(conHoy, enero(13)), enero(13))).toBe(22.5);
  });

  test("la vez que sale de la lista no se olvida", () => {
    const conHoy = anotar(conMejor(15, [vez(8, 20), vez(5, 30)]), enero(12), brazo);
    expect(curl(conHoy).veces).toEqual([vez(12, 22.5), vez(8, 20)]);
    expect(marca(conHoy)).toBe(30);
  });

  test("con la copia de la versión anterior no se sabe, y no se inventa", () => {
    expect(marca(martes)).toBeUndefined();
    expect(marca(anotar(martes, enero(12), brazo))).toBeUndefined();
  });
});

describe("la última vez que hiciste ese día", () => {
  const cifras = (kg: number) => ({ kg, repeticiones: 100, series: 10 });
  const dia = (numero: number, nombre: string, kg?: number) => {
    return { fecha: enero(numero), cubreFecha: enero(numero), nombre, cifras: kg === undefined ? undefined : cifras(kg) };
  };
  // La base los manda del más antiguo al más reciente.
  const entrenamientos = [dia(4, "Pierna", 9000), dia(5, "Brazo", 800), dia(7, "Pierna", 9500), dia(8, "Brazo")];

  test("es la más reciente con ese nombre, antes de ese día", () => {
    expect(ultimaVezDe({ entrenamientos }, "Pierna", enero(11))).toMatchObject({ fecha: enero(7), cifras: cifras(9500) });
    expect(ultimaVezDe({ entrenamientos }, "Pierna", enero(7))).toMatchObject({ fecha: enero(4) });
    expect(ultimaVezDe({ entrenamientos }, "Pierna", enero(4))).toBeNull();
    expect(ultimaVezDe({ entrenamientos }, "Pecho", enero(11))).toBeNull(); // la primera vez
  });

  test("sin sus cifras no sirve para comparar", () => {
    expect(ultimaVezDe({ entrenamientos }, "Brazo", enero(11))).toMatchObject({ fecha: enero(5) });
    expect(ultimaVezDe(martes, "Brazo", enero(12))).toBeUndefined(); // la copia vieja no dice cuál fue
  });

  test("lo que anotas hoy queda listo para la próxima", () => {
    const anotado = anotar(martes, enero(12), brazo);
    const esperado = { fecha: enero(12), cubreFecha: enero(12), nombre: "Brazo" };
    expect(ultimaVezDe(anotado, "Brazo", enero(15))).toEqual({ ...esperado, cifras: { kg: 225, repeticiones: 10, series: 1 } });
  });
});

describe("al llegar el de la base", () => {
  const guardadoA = (guardadoEn: number): Cola => ({ ...COLA_VACIA, guardadoEn });
  const nuevo = { ...martes, leidoEn: 200 };
  const tomas = (cuaderno: Cuaderno) => cuaderno.agua.tomas.map(({ id }) => id);
  const conToma = (id: string, fecha = enero(12)) => {
    return encolar(COLA_VACIA, { usuarioId: "ana", fecha, agua: { tipo: "tomar", toma: toma(id) } });
  };

  test("queda el más reciente de los dos, si son de la misma cuenta", () => {
    expect(recibir(null, martes, COLA_VACIA)).toEqual(martes);
    expect(recibir(nuevo, martes, COLA_VACIA)).toBe(nuevo);
    expect(recibir(martes, martes, COLA_VACIA)).toBe(martes);
    const deBeto = { ...nuevo, usuario: { id: "beto", nombre: "Beto" } };
    expect(recibir(deBeto, martes, COLA_VACIA)).toEqual(martes);
  });

  test("el agua que todavía no llega a la base se suma a la que trae", () => {
    expect(tomas(recibir(martes, nuevo, conToma("b")))).toEqual(["a", "b"]);
    expect(tomas(recibir(martes, nuevo, conToma("de ayer", enero(11))))).toEqual(["a"]);
    const agua = { tipo: "deshacer", tomaId: "a" } as const;
    expect(tomas(recibir(martes, nuevo, encolar(COLA_VACIA, { usuarioId: "ana", fecha: enero(12), agua })))).toEqual([]);
  });

  test("si se leyó antes de guardar tu último vaso, manda el agua de aquí", () => {
    const conDos = { ...martes, agua: { ...martes.agua, tomas: [toma("a"), toma("b")] } };
    expect(tomas(recibir(conDos, nuevo, guardadoA(201)))).toEqual(["a", "b"]);
    expect(tomas(recibir(conDos, nuevo, guardadoA(199)))).toEqual(["a"]); // lo deshiciste en otro dispositivo
    // Al cambiar de día no: el agua de ayer no es la de hoy.
    const deManana = { ...nuevo, hoy: enero(13), agua: { ...nuevo.agua, tomas: [] } };
    expect(tomas(recibir(conDos, deManana, guardadoA(201)))).toEqual([]);
  });

  test("lo que entrenaste ayer y sigue en la cola no se pierde al abrir hoy", () => {
    const cambio = cambioDe(sinSeries, confirmar("x", 22.5))!;
    const cola = encolar(COLA_VACIA, crearEnvio(armarHoy(martes), brazo, cambio));
    const aqui = pasarPagina(anotar(martes, enero(12), brazo), enero(13));
    const deLaBase = { ...pasarPagina(martes, enero(13)), leidoEn: 200 };

    const junto = recibir(aqui, deLaBase, cola);
    expect(armarHoy(junto)).toMatchObject({ racha: 6, falta: null, leidoEn: 200 });
    expect(curl(junto).veces).toEqual([vez(12, 22.5), vez(8, 20)]);
    // Si no queda nada por enviar y la base no lo trae, es que lo borraste en otro dispositivo.
    expect(armarHoy(recibir(aqui, deLaBase, COLA_VACIA)).falta).toMatchObject({ nombre: "Brazo" });
  });
});

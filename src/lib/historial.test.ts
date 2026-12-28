import { describe, expect, test } from "vitest";
import type { Rutina } from "./asistencia";
import { COLA_VACIA, crearEnvio, encolar, type Cola } from "./cola";
import { aplicar, empezar, type Cambio, type EjercicioPlaneado, type Entrenamiento, type Serie } from "./entrenamiento";
import {
  conEnCurso,
  contarMes,
  describirFalta,
  describirHecho,
  diaDe,
  diasParaRegistrar,
  empacarSeries,
  esFalta,
  loUltimo,
  ponerAlDia,
  prellenar,
  primerMes,
  registroDe,
  ultimaHora,
  ultimoDia,
  verMes,
  type DiaLeido,
  type Historial,
} from "./historial";
import type { Hoy } from "./hoy";
import type { EnCurso } from "./sincronizar";

// En enero de 2027 los lunes caen el 4, el 11, el 18 y el 25. Se descansa miércoles y domingo.
const DIAS = ["Pierna", "Superior", "Descanso", "Pierna", "Superior", "Brazo", "Descanso"];
const enero = (dia: number) => `2027-01-${String(dia).padStart(2, "0")}`;

function rutina(vigenteDesde: string, nombres = DIAS): Rutina {
  const dias = nombres.map((nombre, i) => {
    return { diaSemana: i + 1, nombre, esDescanso: nombre === "Descanso", ejercicios: nombre === "Descanso" ? 0 : 5 };
  });
  return { vigenteDesde, dias };
}

const hecho = (dia: number, cubre = dia, nombre = "Pierna") => {
  return { fecha: enero(dia), cubreFecha: enero(cubre), nombre };
};

// Viernes 15: el jueves 7 se perdió, el martes 12 se recuperó el miércoles 13 y falta el jueves 14.
const historial: Historial = {
  usuarioId: "ana",
  hoy: enero(15),
  leidoEn: 100,
  esEjemplo: false,
  rutinas: [rutina(enero(4))],
  entrenamientos: [hecho(4), hecho(5), hecho(8), hecho(9), hecho(11), hecho(13, 12, "Superior")],
  motivos: [],
};
const con = (cambios: Partial<Historial>): Historial => ({ ...historial, ...cambios });

describe("un mes del calendario", () => {
  const dias = verMes(historial, "2027-01");

  test("trae todos los días, con lo que tocaba o lo que hiciste", () => {
    expect(dias).toHaveLength(31);
    expect(dias[0]).toEqual({ fecha: enero(1), estado: "sin-datos", nombre: null, hechoEl: null });
    expect(dias[3]).toEqual({ fecha: enero(4), estado: "hecho", nombre: "Pierna", hechoEl: enero(4) });
    expect(dias[5]).toEqual({ fecha: enero(6), estado: "descanso", nombre: null, hechoEl: null });
    expect(dias[6]).toEqual({ fecha: enero(7), estado: "perdido", nombre: "Pierna", hechoEl: null });
    expect(dias[11]).toEqual({ fecha: enero(12), estado: "recuperado", nombre: "Superior", hechoEl: enero(13) });
    expect(dias[14]).toEqual({ fecha: enero(15), estado: "hoy", nombre: "Superior", hechoEl: null });
  });

  test("el día en que recuperaste sigue siendo de descanso", () => {
    expect(dias[12].estado).toBe("descanso");
  });

  test("cuenta lo cumplido de lo que ya no tiene arreglo", () => {
    // Falta el jueves 14, pero se puede recuperar hasta el domingo: todavía no cuenta en contra.
    expect(contarMes(dias)).toEqual({ cumplidos: 6, total: 7 });
    expect(contarMes(verMes(con({ hoy: enero(18) }), "2027-01"))).toEqual({ cumplidos: 6, total: 10 });
    expect(contarMes(verMes(historial, "2026-12"))).toEqual({ cumplidos: 0, total: 0 });
  });

  test("las faltas son las perdidas, las recuperadas y las que aún puedes recuperar", () => {
    expect(dias.filter(esFalta).map(({ fecha }) => fecha)).toEqual([enero(7), enero(12), enero(14)]);
  });

  test("lleva el nombre de lo que hiciste, aunque la rutina diga otra cosa", () => {
    expect(diaDe(con({ entrenamientos: [hecho(4, 4, "Brazo")] }), enero(4)).nombre).toBe("Brazo");
  });

  test("empieza en tu primera rutina o en tu primer entrenamiento", () => {
    expect(primerMes(historial)).toBe("2027-01");
    const antes = { fecha: "2026-11-30", cubreFecha: "2026-11-30", nombre: "Pierna" };
    expect(primerMes(con({ entrenamientos: [antes] }))).toBe("2026-11");
    expect(primerMes(con({ rutinas: [rutina("2026-12-28")] }))).toBe("2026-12");
    expect(primerMes(con({ rutinas: [], entrenamientos: [] }))).toBe("2027-01");
  });

  test("el último que entrenaste se abre por el día que cumplió", () => {
    expect(ultimoDia(historial)).toBe(enero(12)); // el miércoles 13 recuperaste el martes
    expect(ultimoDia(con({ entrenamientos: [] }))).toBeNull();
  });
});

test("cada falta dice por qué fue y cómo terminó", () => {
  const falta = (dia: number) => diaDe(historial, enero(dia));
  expect(describirFalta(falta(7), "viaje")).toBe("Viaje. Perdido");
  expect(describirFalta(falta(7))).toBe("Sin motivo. Perdido");
  expect(describirFalta(falta(12), "estudio")).toBe("Estudio. Recuperado el 13");
  expect(describirFalta(falta(12))).toBe("Recuperado el 13");
  expect(describirFalta(falta(14))).toBe("Puedes recuperarlo hasta el domingo 17");
  expect(describirFalta(falta(14), "lesion")).toBe("Lesión. Puedes recuperarlo hasta el domingo 17");
});

describe("en qué días pudiste hacer lo de una falta", () => {
  const dias = (falta: number, cambios: Partial<Historial> = {}) => {
    return diasParaRegistrar(registroDe(con(cambios)), enero(falta));
  };

  test("ese mismo o un descanso de después, en la misma semana", () => {
    expect(dias(7)).toEqual([enero(7), enero(10)]);
    expect(dias(5, { entrenamientos: [hecho(4)] })).toEqual([enero(5), enero(6), enero(10)]);
  });

  test("hoy no: lo de hoy se registra entrenando", () => {
    expect(dias(14)).toEqual([enero(14)]);
    expect(dias(14, { hoy: enero(17) })).toEqual([enero(14)]);
    expect(dias(14, { hoy: enero(18) })).toEqual([enero(14), enero(17)]);
  });

  test("un día en que ya entrenaste no sirve", () => {
    const entrenamientos = [hecho(10, 8), hecho(4)];
    expect(dias(7, { entrenamientos })).toEqual([enero(7)]);
    // Ese jueves recuperaste el martes, y después cambiaste la rutina
    expect(dias(7, { entrenamientos: [hecho(7, 5)] })).toEqual([enero(10)]);
  });

  test("si no es una falta, ninguno", () => {
    for (const dia of [4, 6, 12, 15, 16, 1]) expect(dias(dia)).toEqual([]);
  });
});

const serie = (pesoKg: number | null, repeticiones: number): Serie => ({ pesoKg, repeticiones, rir: 2 });
const ejercicio = (id: string, anteriores: Serie[] = []): EjercicioPlaneado => {
  return {
    id,
    nombre: id,
    grupo: "cuadriceps",
    usaPeso: true,
    saltoKg: 2.5,
    nota: null,
    anteriores,
    series: 3,
    repsMin: 8,
    repsMax: 12,
  };
};

test("lo que falta por registrar llega lleno con la última vez, sin el RIR", () => {
  const planeados = [ejercicio("prensa", [serie(100, 12), serie(102.5, 10)]), ejercicio("curl")];
  const { nombre, iniciadoEn, ejercicios } = prellenar({ nombre: "Pierna", ejercicios: planeados });
  const series = ejercicios.map(({ hechas }) => hechas.map(({ pesoKg, repeticiones, rir }) => [pesoKg, repeticiones, rir]));
  expect([nombre, iniciadoEn]).toEqual(["Pierna", null]);
  expect(series).toEqual([
    [[100, 12, null], [102.5, 10, null], [102.5, 10, null]],
    [[null, 8, null], [null, 8, null], [null, 8, null]],
  ]);
  const ids = ejercicios.flatMap(({ hechas }) => hechas.map(({ id }) => id));
  expect(new Set(ids).size).toBe(6);
});

test("al guardarlo viajan las series, sin los ejercicios que quedaron vacíos", () => {
  const planeados = [ejercicio("prensa", [serie(100, 12)]), ejercicio("curl")];
  const lleno = prellenar({ nombre: "Pierna", ejercicios: planeados });
  const quitar = (serieId: string): Cambio => ({ tipo: "quitar", serieId });
  const corregido = ["prensa-0", "curl-0", "curl-1", "curl-2"].map(quitar).reduce(aplicar, lleno);

  const hecha = { pesoKg: 100, repeticiones: 12, rir: null };
  expect(empacarSeries(corregido)).toEqual([{ ejercicioId: "prensa", series: [hecha, hecha] }]);
});

describe("un día que hiciste", () => {
  const alas = (hora: string, id: string): Cambio => {
    const confirmadaEn = `2027-01-15T${hora}:00.000Z`;
    return { tipo: "serie", ejercicioId: "prensa", serie: { ...serie(100, 12), id, confirmadaEn } };
  };
  const series = [alas("23:10", "a"), alas("23:54", "b")];
  const conInicio = (iniciadoEn: string | null) => {
    return series.reduce(aplicar, empezar("Pierna", [ejercicio("prensa"), ejercicio("curl")], null, iniciadoEn));
  };
  const describir = (iniciadoEn: string | null, esEjemplo = false) => {
    return describirHecho({ fecha: enero(15), esEjemplo, entrenamiento: conInicio(iniciadoEn) });
  };

  test("se describe con sus series y su duración, si se sabe", () => {
    expect(describir("2027-01-15T23:00:00.000Z")).toBe("Pierna, 2 series en 54 min");
    expect(describir(null)).toBe("Pierna, 2 series");
    expect(describir(null, true)).toBe("Pierna, 2 series · Ejemplo");
  });

  test("una serie que añades después no cambia la duración", () => {
    expect(ultimaHora(conInicio(null))).toBe("2027-01-15T23:54:00.000Z");
  });
});

describe("lo de este navegador y lo de la base", () => {
  const nueva = (id: string): Cambio => {
    const confirmadaEn = "2027-01-15T23:00:00.000Z";
    return { tipo: "serie", ejercicioId: "prensa", serie: { ...serie(100, 12), id, confirmadaEn } };
  };
  const vacio = empezar("Superior", [ejercicio("prensa")], null, "2027-01-15T22:55:00.000Z");
  const conUna = aplicar(vacio, nueva("a"));
  const conDos = aplicar(conUna, nueva("b"));
  const hoy = { usuario: { id: "ana", nombre: "Ana" }, fecha: enero(15), leidoEn: 90 } as Hoy;
  const abierto = (entrenamiento: Entrenamiento): EnCurso => ({ hoy, entrenamiento });
  const pendiente = encolar(COLA_VACIA, crearEnvio(hoy, conDos, nueva("b")));
  const guardadoA = (guardadoEn: number): Cola => ({ ...COLA_VACIA, guardadoEn });
  const estado = (enCurso: EnCurso | null, cola: Cola, de = historial) => {
    return diaDe(conEnCurso(de, enCurso, cola), enero(15)).estado;
  };

  test("el día aparece hecho aunque falte enviarlo", () => {
    expect(estado(abierto(conDos), pendiente)).toBe("hecho");
    // Ya se guardó, pero el calendario se había leído antes
    expect(estado(abierto(conDos), guardadoA(101))).toBe("hecho");
  });

  test("si la base ya lo tiene todo, manda ella", () => {
    expect(estado(abierto(conDos), guardadoA(100))).toBe("hoy");
    expect(conEnCurso(historial, null, COLA_VACIA)).toBe(historial);
  });

  test("si quitaste la última serie, vuelve a estar por hacer", () => {
    const guardado = con({ entrenamientos: [...historial.entrenamientos, hecho(15)] });
    expect(estado(abierto(vacio), guardadoA(101), guardado)).toBe("hoy");
  });

  test("al recuperar una falta, el que aparece cumplido es ese día", () => {
    const recuperando = { ...conDos, recupera: enero(14) };
    const junto = conEnCurso(historial, abierto(recuperando), pendiente);
    expect(diaDe(junto, enero(14))).toMatchObject({ estado: "recuperado", hechoEl: enero(15) });
  });

  test("lo que otra cuenta dejó abierto no aparece", () => {
    const deBeto = { hoy: { ...hoy, usuario: { id: "beto", nombre: "Beto" } }, entrenamiento: conDos };
    expect(conEnCurso(historial, deBeto, pendiente)).toBe(historial);
  });

  const leido = (cambios: Partial<DiaLeido>): DiaLeido => {
    return { usuarioId: "ana", fecha: enero(15), leidoEn: 100, hecho: null, ...cambios };
  };
  const enLaBase = { fecha: enero(15), esEjemplo: false, entrenamiento: conUna };

  test("al abrir un día se ve lo último que se sabe de él", () => {
    expect(loUltimo(leido({ hecho: enLaBase }), abierto(conDos), pendiente)?.entrenamiento).toBe(conDos);
    expect(loUltimo(leido({ hecho: enLaBase }), abierto(conDos), guardadoA(50))).toBe(enLaBase);
    expect(loUltimo(leido({ hecho: enLaBase }), null, COLA_VACIA)).toBe(enLaBase);
    expect(loUltimo(leido({ hecho: enLaBase }), abierto(vacio), guardadoA(101))).toBeNull();
    // El que está abierto es de otro día
    expect(loUltimo(leido({ fecha: enero(14) }), abierto(conDos), pendiente)).toBeNull();
  });

  test("al abrirlo, el de este navegador recibe lo que hiciste en otro dispositivo", () => {
    const conDosAlla = { ...enLaBase, entrenamiento: conDos };
    const series = (enCurso: EnCurso | null) => enCurso?.entrenamiento.ejercicios[0].hechas.map(({ id }) => id);
    expect(series(ponerAlDia(abierto(conUna), COLA_VACIA, leido({ hecho: conDosAlla })))).toEqual(["a", "b"]);
    expect(series(ponerAlDia(abierto(conUna), COLA_VACIA, leido({ hecho: null })))).toEqual([]);
    // Lo que falta por enviar se conserva
    expect(series(ponerAlDia(abierto(conDos), pendiente, leido({ hecho: enLaBase })))).toEqual(["a", "b"]);
  });

  test("no cambia si es de otro día o si se leyó antes", () => {
    const mio = abierto(conUna);
    expect(ponerAlDia(mio, COLA_VACIA, leido({ fecha: enero(14) }))).toBe(mio);
    expect(ponerAlDia(mio, COLA_VACIA, leido({ usuarioId: "beto" }))).toBe(mio);
    expect(ponerAlDia(mio, COLA_VACIA, leido({ leidoEn: 89 }))).toBe(mio);
    expect(ponerAlDia(null, COLA_VACIA, leido({ hecho: enLaBase }))).toBeNull();
  });
});

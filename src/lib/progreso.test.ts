import { describe, expect, test } from "vitest";
import { COLA_VACIA, crearEnvio, encolar } from "./cola";
import { cambioDe, empezar, reducir, sumar, type Accion, type EjercicioPlaneado } from "./entrenamiento";
import { diaDeLaSemana, type Fecha } from "./fechas";
import type { Hoy } from "./hoy";
import type { Marca } from "./marcas";
import {
  cambioEntre,
  compararDia,
  compararSemana,
  conLoDeAqui,
  describirAvance,
  ejercicioInicial,
  escribirSuma,
  mejoresDe,
  primeraSemana,
  puntosDe,
  subidaDe,
  vaEnKilos,
  verSemana,
  type EjercicioConSesiones,
  type Progreso,
  type Sesion,
} from "./progreso";

// En enero de 2027 el lunes cae 4, 11, 18 y 25. Se entrena lunes, martes, jueves y viernes.
const enero = (dia: number) => `2027-01-${String(dia).padStart(2, "0")}`;
const SEMANA = ["Pierna", "Brazo", "Descanso", "Pierna", "Brazo", "Descanso", "Descanso"];
const dias = SEMANA.map((nombre, i) => {
  return { diaSemana: i + 1, nombre, esDescanso: nombre === "Descanso", ejercicios: nombre === "Descanso" ? 0 : 1 };
});

const serie = (pesoKg: number | null, repeticiones: number): Marca => ({ pesoKg, repeticiones });
const sesion = (fecha: Fecha, series: Marca[], orden = 1): Sesion => {
  return { fecha, orden, series, objetivo: { series: 2, repsMin: 8, repsMax: 12 } };
};
const prensa = (sesiones: Sesion[]): EjercicioConSesiones => {
  return { id: "prensa", nombre: "Prensa", grupo: "cuadriceps", usaPeso: true, saltoKg: 2.5, sesiones };
};
const curl = (sesiones: Sesion[]): EjercicioConSesiones => {
  return { id: "curl", nombre: "Curl", grupo: "biceps", usaPeso: true, saltoKg: 1, sesiones };
};
const plancha = (sesiones: Sesion[]): EjercicioConSesiones => {
  return { id: "plancha", nombre: "Elevaciones", grupo: "abdomen", usaPeso: false, saltoKg: 1, sesiones };
};

// Hiciste todo lo de la semana del 4, y de la del 11 te faltó el viernes. Hoy es martes 19 y ya hiciste lo del lunes.
const HECHOS = [4, 5, 7, 8, 11, 12, 14, 18];
const progreso: Progreso = {
  usuarioId: "ana",
  hoy: enero(19),
  leidoEn: 100,
  esEjemplo: false,
  rutinas: [{ vigenteDesde: enero(4), dias }],
  entrenamientos: HECHOS.map((dia) => {
    return { fecha: enero(dia), cubreFecha: enero(dia), nombre: SEMANA[diaDeLaSemana(enero(dia)) - 1] };
  }),
  ejercicios: [
    prensa([
      sesion(enero(4), [serie(80, 10), serie(80, 10)]), // 1600
      sesion(enero(7), [serie(80, 12), serie(80, 12)]), // 1920
      sesion(enero(11), [serie(82.5, 10), serie(82.5, 8)]), // 1485
      sesion(enero(14), [serie(82.5, 10), serie(82.5, 10)]), // 1650
      sesion(enero(18), [serie(82.5, 12), serie(82.5, 12)]), // 1980
    ]),
    curl([5, 8, 12].map((dia) => sesion(enero(dia), [serie(20, 10), serie(20, 10)]))), // 400 cada uno
    plancha([sesion(enero(18), [serie(null, 15)], 2)]),
  ],
  mediciones: [],
};

describe("cada sesión de un ejercicio", () => {
  const [enKilos, , sinPeso] = progreso.ejercicios;

  test("vale por su mejor serie, y suma todo lo que levantaste", () => {
    const puntos = puntosDe(enKilos);
    expect(puntos.map(({ valor }) => valor)).toEqual([80, 80, 82.5, 82.5, 82.5]);
    const series = [serie(82.5, 10), serie(82.5, 8)];
    expect(puntos[2]).toEqual({ fecha: enero(11), series, mejor: series[0], valor: 82.5, total: 1485 });
  });

  test("dice de dónde sale el total", () => {
    const suma = (enKilos: boolean, ...series: Marca[]) => escribirSuma({ series }, enKilos)?.replaceAll("\u00a0", " ");
    expect(suma(true, serie(35, 13), serie(35, 7), serie(35, 7))).toBe("35 × 13 + 35 × 7 + 35 × 7"); // 945 kg
    expect(suma(true, serie(82.5, 10))).toBe("82,5 × 10");
    expect(suma(true, serie(80, 10), serie(null, 8))).toBe("80 × 10"); // la que no tiene peso no sumó kilos
    expect(suma(false, serie(null, 15), serie(null, 12))).toBe("15 + 12");
    expect(suma(false, serie(null, 15))).toBeUndefined(); // sería repetir el total
  });

  test("sin peso se mide en repeticiones", () => {
    expect(vaEnKilos(sinPeso)).toBe(false);
    const quince = serie(null, 15);
    expect(puntosDe(sinPeso)).toEqual([{ fecha: enero(18), series: [quince], mejor: quince, valor: 15, total: 15 }]);
  });

  test("si usa peso y nunca lo anotaste, también; y si lo olvidaste una vez, esa no sale", () => {
    const olvidado = sesion(enero(4), [serie(null, 10)]);
    expect(puntosDe(prensa([olvidado])).map(({ valor }) => valor)).toEqual([10]);
    const puntos = puntosDe(prensa([olvidado, sesion(enero(7), [serie(80, 8)])]));
    expect(puntos.map(({ fecha }) => fecha)).toEqual([enero(7)]);
  });

  test("los récords son de la primera vez que llegaste a ellos", () => {
    const { serie: mejor, dia } = mejoresDe(puntosDe(enKilos));
    expect(mejor).toMatchObject({ fecha: enero(18), mejor: serie(82.5, 12) }); // mismo peso, más repeticiones
    expect(dia).toMatchObject({ fecha: enero(18), total: 1980 });
    const igualados = [sesion(enero(4), [serie(80, 10)]), sesion(enero(7), [serie(80, 10)])];
    const primero = { fecha: enero(4) };
    expect(mejoresDe(puntosDe(prensa(igualados)))).toMatchObject({ serie: primero, dia: primero });
    expect(mejoresDe([])).toEqual({ serie: undefined, dia: undefined });
  });

  test("la sugerencia sale de la última sesión y de lo que tocaba en ella", () => {
    expect(subidaDe(enKilos)).toMatchObject({ listo: true, titulo: "Prueba 85 kg" });
    expect(subidaDe(sinPeso)).toBeNull();
  });

  test("el avance se mide en kilos y, con el mismo peso, en repeticiones", () => {
    const avance = (primera: Marca, ultima: Marca, hoy = enero(19)) => {
      const ejercicio = prensa([sesion(enero(4), [primera]), sesion(enero(18), [ultima])]);
      return describirAvance(puntosDe(ejercicio), vaEnKilos(ejercicio), hoy);
    };
    expect(avance(serie(80, 10), serie(100, 6))).toBe("+20 kg desde el 4 de enero");
    expect(avance(serie(80, 10), serie(77.5, 12))).toBe("−2,5 kg desde el 4 de enero");
    expect(avance(serie(80, 10), serie(80, 11))).toBe("+1 repetición desde el 4 de enero, con el mismo peso");
    expect(avance(serie(80, 10), serie(80, 10))).toBe("Igual que el 4 de enero");
    expect(avance(serie(null, 10), serie(null, 15))).toBe("+5 repeticiones desde el 4 de enero");
  });

  test("al entrar ves el primer ejercicio de tu último entrenamiento", () => {
    expect(ejercicioInicial(progreso.ejercicios)?.id).toBe("prensa");
    const conOrden = [
      plancha([sesion(enero(18), [serie(null, 15)], 1)]),
      prensa([sesion(enero(18), [serie(80, 8)], 2)]),
    ];
    expect(ejercicioInicial(conOrden)?.id).toBe("plancha");
    expect(ejercicioInicial([])).toBeUndefined();
  });
});

describe("la semana", () => {
  test("cuenta los días cumplidos, la racha al cerrarla y los kilos de cada músculo", () => {
    const semana = verSemana(progreso, enero(4));
    expect(semana).toMatchObject({ domingo: enero(10), enCurso: false, cumplidos: 4, programados: 4, racha: 4 });
    expect(semana.total).toEqual({ kg: 4320, repeticiones: 84, series: 8 });
    expect(semana.grupos.map(({ grupo, total }) => [grupo, total.kg])).toEqual([
      ["biceps", 800],
      ["cuadriceps", 3520],
    ]);
  });

  test("la primera no tiene con qué compararse", () => {
    expect(primeraSemana(progreso)).toBe(enero(4));
    const semana = verSemana(progreso, enero(4));
    expect(semana).toMatchObject({ esPrimera: true, antes: null });
    expect(compararSemana(semana, "kg")).toMatch(/primera semana/);
  });

  test("una que ya terminó se compara con la anterior entera", () => {
    const semana = verSemana(progreso, enero(11));
    expect(semana).toMatchObject({ cumplidos: 3, programados: 4, racha: 0 }); // el viernes se perdió
    expect(semana.antes?.kg).toBe(4320);
    expect(semana.total.kg).toBe(3535);
    expect(compararSemana(semana, "kg")).toBe("18 % menos que la semana anterior");
    expect(compararSemana(semana, "series")).toBe("2 series menos que la semana anterior");
  });

  test("la que está en curso se compara con los mismos días, no con la semana entera", () => {
    const semana = verSemana(progreso, enero(18));
    expect(semana).toMatchObject({ enCurso: true, cumplidos: 1, programados: 4, racha: 1 });
    expect(semana.antes?.kg).toBe(1485); // solo el lunes 11
    expect(compararSemana(semana, "kg")).toBe("33 % más que en los mismos días de la semana anterior");
    expect(compararSemana(semana, "series")).toBe("1 serie más que en los mismos días de la semana anterior");
  });

  test("si recuperaste una falta otro día, se compara el día que tocaba", () => {
    // Lo del lunes 11 lo hiciste el miércoles 13
    const entrenamientos = progreso.entrenamientos.map((dia) => {
      return dia.fecha === enero(11) ? { ...dia, fecha: enero(13) } : dia;
    });
    const [sesiones, ...otros] = progreso.ejercicios;
    const movida = sesiones.sesiones.map((una) => (una.fecha === enero(11) ? { ...una, fecha: enero(13) } : una));
    const conFalta = { ...progreso, entrenamientos, ejercicios: [prensa(movida), ...otros] };
    expect(verSemana(conFalta, enero(18)).antes?.kg).toBe(1485);
  });

  test("lo que entrenaste después no cambia la racha con la que cerraste", () => {
    const seguido = { ...progreso, entrenamientos: progreso.entrenamientos.filter(({ fecha }) => fecha !== enero(18)) };
    expect(verSemana(seguido, enero(4)).racha).toBe(4);
    expect(verSemana(progreso, enero(4)).racha).toBe(4);
  });

  test("si no entrenaste, lo dice", () => {
    const domingo = { ...progreso, hoy: enero(25) };
    expect(compararSemana(verSemana(domingo, enero(25)), "kg")).toBe("Aún no has entrenado esta semana.");
    const sinUna = { ...domingo, entrenamientos: progreso.entrenamientos.filter(({ fecha }) => fecha < enero(11)) };
    expect(compararSemana(verSemana(sinUna, enero(11)), "kg")).toBe("No entrenaste esta semana.");
    const despuesDeUnaVacia = {
      ...progreso,
      entrenamientos: progreso.entrenamientos.filter(({ fecha }) => fecha < enero(11) || fecha > enero(17)),
    };
    expect(compararSemana(verSemana(despuesDeUnaVacia, enero(18)), "kg")).toMatch(/no entrenaste esos días/);
  });

  test("si antes solo hiciste ejercicios sin peso, se comparan las series", () => {
    const sinKilos = {
      ...progreso,
      ejercicios: [
        plancha([sesion(enero(4), [serie(null, 15)]), sesion(enero(11), [serie(null, 15)])]),
        prensa([sesion(enero(12), [serie(80, 10)])]),
      ],
    };
    const semana = verSemana(sinKilos, enero(11));
    expect(semana.haySinPeso).toBe(true);
    expect(compararSemana(semana, "kg")).toMatch(/solo hiciste ejercicios sin peso/);
    expect(compararSemana(semana, "series")).toBe("1 serie más que la semana anterior");
  });

  test("el cambio de los kilos va en porcentaje y el de las series se cuenta", () => {
    const cifras = (kg: number, series: number) => ({ kg, repeticiones: 0, series });
    expect(cambioEntre(cifras(1040, 12), cifras(1000, 10), "kg")).toBe(4);
    expect(cambioEntre(cifras(1040, 12), cifras(1000, 10), "series")).toBe(2);
    expect(cambioEntre(cifras(1040, 12), null, "kg")).toBeNull();
    expect(cambioEntre(cifras(1040, 12), cifras(0, 10), "kg")).toBeNull(); // antes lo hacías sin peso
  });
});

describe("lo que llevas en este navegador", () => {
  const planeado = (id: string): EjercicioPlaneado => {
    const datos = { nombre: id, grupo: "cuadriceps", usaPeso: true, saltoKg: 2.5, nota: null, anteriores: [] } as const;
    return { id, ...datos, anteriores: [], series: 1, repsMin: 8, repsMax: 12 };
  };
  const hoy = { fecha: enero(19), usuario: { id: "ana", nombre: "Ana" }, leidoEn: 50 } as Hoy;
  const confirmar = (id: string): Accion => {
    return { tipo: "confirmar", serie: { ...serie(90, 8), rir: null }, id, ahora: "2027-01-19T23:00:00.000Z" };
  };
  const vacio = empezar("Pierna", [planeado("prensa"), planeado("hack")], null, null);
  const entrenamiento = [confirmar("x"), { tipo: "seguir" } as const, confirmar("y")].reduce(reducir, vacio);
  const enCurso = { hoy, entrenamiento };
  const cola = encolar(COLA_VACIA, crearEnvio(hoy, entrenamiento, cambioDe(vacio, confirmar("x"))!));

  test("cuenta aunque la base todavía no lo tenga, también un ejercicio nuevo", () => {
    const junto = conLoDeAqui(progreso, enCurso, cola);
    expect(junto.entrenamientos.at(-1)).toEqual({ fecha: enero(19), cubreFecha: enero(19), nombre: "Pierna" });
    expect(puntosDe(junto.ejercicios[0]).at(-1)).toMatchObject({ fecha: enero(19), valor: 90 });
    expect(junto.ejercicios.map(({ id }) => id)).toEqual(["prensa", "curl", "plancha", "hack"]);
    expect(junto.ejercicios.at(-1)?.sesiones).toMatchObject([{ fecha: enero(19), orden: 2 }]);
    expect(verSemana(junto, enero(18)).cumplidos).toBe(2);
  });

  test("repetirlo no lo cuenta dos veces", () => {
    const junto = conLoDeAqui(progreso, enCurso, cola);
    expect(conLoDeAqui(junto, enCurso, cola)).toEqual(junto);
  });

  test("si la base ya lo tiene, manda la base", () => {
    expect(conLoDeAqui(progreso, enCurso, COLA_VACIA)).toBe(progreso);
    expect(conLoDeAqui(progreso, null, COLA_VACIA)).toBe(progreso);
  });

  test("si quitaste la única serie de hoy, el ejercicio sale de la lista", () => {
    const conHack = { ...progreso, ejercicios: [{ ...prensa([sesion(enero(19), [serie(60, 8)])]), id: "hack" }] };
    expect(conLoDeAqui(conHack, { hoy, entrenamiento: vacio }, cola).ejercicios).toEqual([]);
  });
});

describe("el resumen, comparado con la última vez que hiciste ese día", () => {
  const cifras = (...series: [number | null, number][]) => sumar(series.map(([kg, reps]) => serie(kg, reps)));
  const antes = (suyas: ReturnType<typeof cifras>) => {
    return { fecha: enero(14), cubreFecha: enero(14), nombre: "Pierna", cifras: suyas };
  };
  const base = antes(cifras([100, 10], [100, 10])); // 2.000 kg

  test("dice cuántos kilos más, y con qué día compara", () => {
    expect(compararDia(cifras([100, 12], [100, 12]), base, enero(18))).toEqual({
      titulo: "400 kg más que la última vez",
      detalle: "El jueves 14 de enero hiciste Pierna con 2.000 kg.",
    });
    expect(compararDia(cifras([100, 10], [100, 10]), base, enero(18)).titulo).toBe("Igual que la última vez");
  });

  test("si levantaste menos y se sabe por qué, lo explica", () => {
    expect(compararDia(cifras([100, 10]), base, enero(18))).toEqual({
      titulo: "1.000 kg menos que la última vez",
      detalle: "El jueves 14 de enero hiciste Pierna con 2.000 kg. Hoy hiciste 1 serie menos.",
    });
    const { detalle } = compararDia(cifras([105, 8], [105, 8]), base, enero(18));
    expect(detalle).toMatch(/más peso y bajaron las repeticiones/);
    expect(compararDia(cifras([100, 9], [100, 9]), base, enero(18)).detalle).toMatch(/2\.000 kg\.$/);
  });

  test("un día sin pesos compara las repeticiones", () => {
    const sinPeso = antes(cifras([null, 10], [null, 10]));
    expect(compararDia(cifras([null, 12], [null, 9]), sinPeso, enero(18))).toEqual({
      titulo: "1 repetición más que la última vez",
      detalle: "El jueves 14 de enero hiciste Pierna con 20 repeticiones.",
    });
  });

  test("los decimales no dejan diferencias que no existen", () => {
    const conRestos = antes(cifras([12.3, 1], [12.3, 2])); // en coma flotante no da lo mismo que 12.3 × 3
    expect(compararDia(cifras([12.3, 3], [null, 1]), conRestos, enero(18)).titulo).toBe("Igual que la última vez");
  });
});

import { describe, expect, test } from "vitest";
import { nombreDelDia } from "./formato";
import {
  comoSeGuarda,
  gemelosDe,
  inicioDelCambio,
  mismoDia,
  objetivoInicial,
  ponerAlDia,
  RUTAS,
  SEMANA_VACIA,
  tocayosDe,
  type Dia,
  type EjercicioDelDia,
} from "./rutina";

function ejercicio(ejercicioId: string, series = 3, repsMin = 8, repsMax = 12): EjercicioDelDia {
  return { ejercicioId, series, repsMin, repsMax };
}

const pierna = [ejercicio("prensa"), ejercicio("rumano", 3, 8, 10), ejercicio("talones", 4, 12, 15)];

// Pierna el lunes y el jueves, Superior el martes, y lo demás descanso
function semana(cambios: Record<number, Partial<Dia>> = {}): Dia[] {
  const base: Record<number, Partial<Dia>> = {
    1: { nombre: "Pierna", esDescanso: false, ejercicios: pierna },
    2: { nombre: "Superior", esDescanso: false, ejercicios: [ejercicio("banca", 4, 6, 10)] },
    4: { nombre: "Pierna", esDescanso: false, ejercicios: pierna },
  };
  return SEMANA_VACIA.map((dia) => ({ ...dia, ...base[dia.diaSemana], ...cambios[dia.diaSemana] }));
}

const LUNES = semana()[0];

// Edita el lunes y dice cómo quedaría el jueves
function jueves(ahora: Partial<Dia>, dias = semana()) {
  const gemelos = gemelosDe(dias, dias[0], { ...dias[0], ...ahora });
  expect(gemelos.length).toBeLessThanOrEqual(1);
  return gemelos.at(0);
}

describe("desde cuándo vale un cambio", () => {
  test("desde hoy o, si ya entrenaste, desde mañana", () => {
    expect(inicioDelCambio("2027-01-28", false)).toBe("2027-01-28");
    expect(inicioDelCambio("2027-01-28", true)).toBe("2027-01-29");
    expect(inicioDelCambio("2027-01-31", true, "2027-01-04")).toBe("2027-02-01");
  });

  test("si la última versión empieza mañana, el cambio va en esa", () => {
    // Entrenó, cambió la rutina y después borró ese entrenamiento
    expect(inicioDelCambio("2027-01-28", false, "2027-01-29")).toBe("2027-01-29");
  });
});

describe("si dos días son iguales", () => {
  test("cambia el nombre, el descanso, un ejercicio, sus series o el orden", () => {
    expect(mismoDia(LUNES, semana()[0])).toBe(true);
    const distintos: Partial<Dia>[] = [
      { nombre: "Glúteo" },
      { esDescanso: true },
      { ejercicios: pierna.slice(1) },
      { ejercicios: pierna.toReversed() },
      { ejercicios: pierna.with(0, ejercicio("prensa", 4)) },
      { ejercicios: pierna.with(0, ejercicio("prensa", 3, 8, 11)) },
    ];
    for (const cambio of distintos) expect(mismoDia(LUNES, { ...LUNES, ...cambio })).toBe(false);
  });
});

describe("copiar los cambios al día gemelo", () => {
  test("un ejercicio nuevo se agrega con sus series", () => {
    const hack = ejercicio("hack", 4, 6, 8);
    expect(jueves({ ejercicios: [...pierna, hack] })).toEqual({
      dia: { ...semana()[3], ejercicios: [...pierna, hack] },
      cambios: [{ tipo: "agregar", ejercicioId: "hack", ahora: hack }],
    });
  });

  test("uno que quitas, se quita", () => {
    const gemelo = jueves({ ejercicios: pierna.slice(1) });
    expect(gemelo?.cambios).toEqual([{ tipo: "quitar", ejercicioId: "prensa" }]);
    expect(gemelo?.dia.ejercicios).toEqual(pierna.slice(1));
  });

  test("lo que ese día ya tenía distinto se conserva", () => {
    // El jueves hace la prensa con 5 series, y además un ejercicio que el lunes no tiene
    const suyos = [ejercicio("prensa", 5, 8, 12), pierna[1], pierna[2], ejercicio("curl")];
    const dias = semana({ 4: { nombre: "Pierna", esDescanso: false, ejercicios: suyos } });

    // El lunes solo cambia las repeticiones de la prensa: las 5 series del jueves se quedan
    const gemelo = jueves({ ejercicios: pierna.with(0, ejercicio("prensa", 3, 6, 8)) }, dias);
    expect(gemelo?.dia.ejercicios).toEqual([ejercicio("prensa", 5, 6, 8), ...suyos.slice(1)]);
    expect(gemelo?.cambios).toEqual([
      { tipo: "objetivo", ejercicioId: "prensa", antes: suyos[0], ahora: ejercicio("prensa", 5, 6, 8) },
    ]);
  });

  test("un ejercicio que solo tiene el lunes no aparece en el jueves por cambiarle las series", () => {
    const dias = semana({ 4: { nombre: "Pierna", esDescanso: false, ejercicios: pierna.slice(1) } });
    expect(jueves({ ejercicios: pierna.with(0, ejercicio("prensa", 5)) }, dias)).toBeUndefined();
  });

  test("si ya quedaba igual, no hay nada que preguntar", () => {
    const conCuatro = pierna.with(0, ejercicio("prensa", 4));
    const dias = semana({ 4: { nombre: "Pierna", esDescanso: false, ejercicios: conCuatro } });
    expect(jueves({ ejercicios: conCuatro }, dias)).toBeUndefined();
    expect(jueves({})).toBeUndefined();
  });

  test("el nombre nuevo también se copia", () => {
    const gemelo = jueves({ nombre: "Pierna y glúteo" });
    expect(gemelo?.dia.nombre).toBe("Pierna y glúteo");
    expect(gemelo?.cambios).toEqual([{ tipo: "nombre", antes: "Pierna", ahora: "Pierna y glúteo" }]);
    expect(jueves({ nombre: "PIERNA" })?.dia.nombre).toBe("PIERNA");
  });

  test("el orden se copia si los dos días lo tenían igual", () => {
    const [prensa, rumano, talones] = pierna;
    const gemelo = jueves({ ejercicios: [rumano, prensa, talones] });
    expect(gemelo?.dia.ejercicios).toEqual([rumano, prensa, talones]);
    expect(gemelo?.cambios).toEqual([{ tipo: "orden" }]);

    // Uno nuevo en medio entra en su lugar, y eso no es cambiar el orden
    const enMedio = jueves({ ejercicios: [prensa, ejercicio("hack"), rumano, talones] });
    expect(enMedio?.dia.ejercicios.map(({ ejercicioId }) => ejercicioId)).toEqual(["prensa", "hack", "rumano", "talones"]);
    expect(enMedio?.cambios.map(({ tipo }) => tipo)).toEqual(["agregar"]);
  });

  test("con otro orden propio, lo nuevo va al final", () => {
    const [prensa, rumano, talones] = pierna;
    const dias = semana({ 4: { nombre: "Pierna", esDescanso: false, ejercicios: [talones, prensa, rumano] } });
    const hack = ejercicio("hack");
    const gemelo = jueves({ ejercicios: [rumano, hack, prensa, talones] }, dias);
    expect(gemelo?.dia.ejercicios).toEqual([talones, prensa, rumano, hack]);
    expect(gemelo?.cambios.map(({ tipo }) => tipo)).toEqual(["agregar"]);
  });

  test("solo pregunta por días que se llamaban igual y se entrenan", () => {
    const ejercicios = pierna.slice(1);
    const conJueves = (cambio: Partial<Dia>) => semana({ 4: { nombre: "Pierna", esDescanso: false, ejercicios: pierna, ...cambio } });
    expect(jueves({ ejercicios }, conJueves({ nombre: "PIERNA" }))?.dia.diaSemana).toBe(4);
    expect(jueves({ ejercicios }, conJueves({ nombre: "Glúteo" }))).toBeUndefined();
    expect(jueves({ ejercicios }, conJueves({ esDescanso: true }))).toBeUndefined();
  });

  test("pasar el día a descanso o vaciarlo no toca al otro", () => {
    expect(jueves({ esDescanso: true })).toBeUndefined();
    expect(jueves({ ejercicios: [] })).toBeUndefined();
  });

  test("con dos gemelos, cada uno con lo suyo", () => {
    const dias = semana({ 6: { nombre: "Pierna", esDescanso: false, ejercicios: pierna.slice(0, 2) } });
    const gemelos = gemelosDe(dias, dias[0], { ...dias[0], ejercicios: [pierna[0], pierna[1], ejercicio("hack")] });
    expect(gemelos.map(({ dia, cambios }) => [dia.diaSemana, cambios.map(({ tipo }) => tipo)])).toEqual([
      [4, ["agregar", "quitar"]],
      [6, ["agregar"]],
    ]);
  });

  test("no modifica la semana que recibe", () => {
    const dias = semana();
    gemelosDe(dias, dias[0], { ...dias[0], ejercicios: pierna.toReversed() });
    expect(dias).toEqual(semana());
  });
});

describe("si el día cambió mientras lo editabas", () => {
  const editado = { ...LUNES, nombre: "Pierna pesada", ejercicios: [...pierna.with(1, ejercicio("rumano", 5, 8, 10)), ejercicio("hack")] };
  const borrador = { antes: LUNES, ahora: editado };

  test("tus cambios quedan encima de lo más reciente", () => {
    // Mientras tanto, desde otro dispositivo se quitó la prensa y se cambiaron los talones
    const reciente = { ...LUNES, ejercicios: [pierna[1], ejercicio("talones", 5, 15, 20)] };
    expect(ponerAlDia(borrador, reciente)).toEqual({
      antes: reciente,
      ahora: {
        ...reciente,
        nombre: "Pierna pesada",
        ejercicios: [ejercicio("rumano", 5, 8, 10), ejercicio("talones", 5, 15, 20), ejercicio("hack")],
      },
    });
  });

  test("si nada cambió, o si lo reciente es lo que guardaste, no hace nada", () => {
    expect(ponerAlDia(borrador, semana()[0])).toEqual(borrador);
    expect(ponerAlDia(borrador, editado)).toEqual({ antes: editado, ahora: editado });
  });

  test("el descanso queda como lo dejó el último que lo tocó", () => {
    const otroNombre = { ...LUNES, nombre: "Glúteo" };
    expect(ponerAlDia({ antes: LUNES, ahora: { ...LUNES, esDescanso: true } }, otroNombre).ahora).toEqual({ ...otroNombre, esDescanso: true });
    expect(ponerAlDia(borrador, { ...LUNES, esDescanso: true }).ahora.esDescanso).toBe(true);
  });
});

test("al guardar, un día que se entrena siempre tiene nombre", () => {
  const nombre = (cambio: Partial<Dia>) => comoSeGuarda({ ...LUNES, ...cambio }).nombre;
  expect(nombre({ nombre: "  Pierna   y glúteo " })).toBe("Pierna y glúteo");
  expect(nombre({ nombre: "  " })).toBe("Lunes");
  expect(nombre({ nombre: "", diaSemana: 3 })).toBe("Miércoles");
  expect(nombre({ nombre: "", esDescanso: true })).toBe("");
});

test("un día sin nombre no tiene tocayos", () => {
  const dias = semana({ 5: { esDescanso: false }, 6: { esDescanso: false } });
  expect(tocayosDe(dias, dias[4])).toEqual([]);
  expect(tocayosDe(dias, dias[0]).map(({ diaSemana }) => diaSemana)).toEqual([4]);
});

test("un ejercicio entra a un día con las series que ya tiene en otro", () => {
  expect(objetivoInicial(semana(), "banca")).toEqual({ series: 4, repsMin: 6, repsMax: 10 });
  expect(objetivoInicial(semana(), "nuevo")).toEqual({ series: 3, repsMin: 8, repsMax: 12 });
});

test("la dirección de cada día es su nombre sin tildes", () => {
  const sinTildes = (texto: string) => texto.normalize("NFD").replace(/\p{M}/gu, "");
  expect(RUTAS).toEqual(SEMANA_VACIA.map(({ diaSemana }) => sinTildes(nombreDelDia(diaSemana))));
});

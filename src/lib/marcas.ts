import { LIMITES_SERIE, type EjercicioEnCurso, type EjercicioPlaneado, type Serie } from "./entrenamiento";
import { escribirNumero, plural, redondear } from "./formato";

// Cuánto mejoras en cada ejercicio: tu mejor serie, los récords y cuándo toca subir de peso.

export type Marca = Pick<Serie, "pesoKg" | "repeticiones">;

// Lo que se compara: los kilos o, si no usa peso, las repeticiones. Null: no anotaste el peso.
export function medir({ pesoKg, repeticiones }: Marca, usaPeso: boolean) {
  return usaPeso ? pesoKg : repeticiones;
}

// "102,5 kg" o "12 repeticiones"
export function escribirMedida(valor: number, usaPeso: boolean) {
  return usaPeso ? `${escribirNumero(valor)} kg` : plural(valor, "repetición", "repeticiones");
}

// La más pesada y, entre las que empatan, la de más repeticiones. Si se repite, la primera.
export function mejorSerie<Hecha extends Marca>(series: Hecha[], usaPeso: boolean): Hecha | null {
  const valor = (serie: Hecha) => medir(serie, usaPeso) ?? -1;
  const [mejor] = series.toSorted((a, b) => valor(b) - valor(a) || b.repeticiones - a.repeticiones);
  return mejor && medir(mejor, usaPeso) !== null ? mejor : null;
}

// La más alta entre la que ya tenías y las de estas series
export function mejorMarca(antes: number | null, series: Marca[], usaPeso: boolean): number | null {
  const mejor = mejorSerie(series, usaPeso);
  const marca = mejor && medir(mejor, usaPeso);
  if (antes === null || marca === null) return antes ?? marca;
  return Math.max(antes, marca);
}

// Tu mejor marca de cada ejercicio, por su id. No están los que nunca has hecho.
export type Marcas = Map<string, number>;

export type RecordPersonal = { id: string; nombre: string; usaPeso: boolean; marca: number; antes: number };

// Los récords de un entrenamiento, comparado con tus marcas de los días anteriores. La primera vez que haces un
// ejercicio no cuenta: no hay con qué comparar.
export function recordsDe({ ejercicios }: { ejercicios: EjercicioEnCurso[] }, marcas: Marcas) {
  return ejercicios.flatMap((ejercicio) => superar(ejercicio, ejercicio.hechas, marcas.get(ejercicio.id)) ?? []);
}

// El que harías con esta serie. Si ya hiciste uno hoy, tiene que superar ese.
export function recordCon(ejercicio: EjercicioEnCurso, serie: Marca, marcas: Marcas) {
  const antes = marcas.get(ejercicio.id);
  return superar(ejercicio, [serie], superar(ejercicio, ejercicio.hechas, antes)?.marca ?? antes);
}

function superar(
  { id, nombre, usaPeso }: EjercicioEnCurso,
  series: Marca[],
  antes: number | undefined,
): RecordPersonal | null {
  const marca = mejorMarca(null, series, usaPeso);
  return antes !== undefined && marca !== null && marca > antes ? { id, nombre, usaPeso, marca, antes } : null;
}

export type Subida = { pesoKg: number; siguienteKg: number; listo: boolean };

type Ultima = Pick<EjercicioPlaneado, "usaPeso" | "saltoKg" | "series" | "repsMax"> & { anteriores: Marca[] };

// Toca subir cuando la última vez hiciste las series del plan con el máximo de repeticiones, todas con el mismo
// peso: el más alto de ese día. Null si no hay peso del cual partir.
export function cuandoSubir({ usaPeso, saltoKg, series, repsMax, anteriores }: Ultima): Subida | null {
  const pesoKg = mejorMarca(null, anteriores, true);
  if (!usaPeso || pesoKg === null) return null;
  const siguienteKg = redondear(pesoKg + saltoKg);
  if (siguienteKg > LIMITES_SERIE.pesoKg[1]) return null;
  const alMaximo = anteriores.filter((serie) => serie.pesoKg === pesoKg && serie.repeticiones >= repsMax);
  return { pesoKg, siguienteKg, listo: alMaximo.length >= series };
}

// Qué peso usar la próxima vez, y por qué
export function describirSubida(
  { pesoKg, siguienteKg, listo }: Subida,
  { series, repsMax }: Pick<EjercicioPlaneado, "series" | "repsMax">,
) {
  const todas = series === 1 ? "la serie" : `las ${series} series`;
  const meta = `${plural(repsMax, "repetición", "repeticiones")} en ${todas}`;
  const siguiente = `${escribirNumero(siguienteKg)} kg`;
  return listo
    ? { titulo: `Prueba ${siguiente}`, detalle: `La última vez llegaste a ${meta}.` }
    : { titulo: `Sigue con ${escribirNumero(pesoKg)} kg`, detalle: `Cuando llegues a ${meta}, sube a ${siguiente}.` };
}

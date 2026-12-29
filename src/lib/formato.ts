import type { EjercicioPlaneado, Serie } from "./entrenamiento";
import type { Objetivo } from "./rutina";

const NUMERO = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 });
const LISTA_CON_O = new Intl.ListFormat("es", { type: "disjunction" });
const LISTA_CON_Y = new Intl.ListFormat("es", { type: "conjunction" });

// 102.5 pasa a "102,5"
export function escribirNumero(valor: number) {
  return NUMERO.format(valor);
}

// "102,5" y "102.5" pasan a 102.5; vacío pasa a 0. Se queda con dos decimales.
export function leerNumero(texto: string) {
  const valor = Number.parseFloat(texto.replace(",", ".")) || 0;
  return Math.round(valor * 100) / 100;
}

// plural(1, "serie") da "1 serie" y plural(3, "serie"), "3 series"
export function plural(cantidad: number, palabra: string) {
  return `${cantidad} ${palabra}${cantidad === 1 ? "" : "s"}`;
}

// 72000 milisegundos pasan a "1:12". Una fracción cuenta como un segundo entero: "0:00" es que ya terminó.
export function escribirReloj(ms: number) {
  const segundos = Math.ceil(ms / 1000);
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, "0")}`;
}

// "13:30" pasa a "1:30 p. m.". Con espacios que no se parten al final de un renglón.
export function escribirHora(hora: string) {
  const [horas, minutos] = hora.split(":");
  return `${Number(horas) % 12 || 12}:${minutos}\u00a0${Number(horas) < 12 ? "a" : "p"}.\u00a0m.`;
}

// ["hoy", "el viernes", "el domingo"] pasa a "hoy, el viernes o el domingo"
export function unirConO(opciones: string[]) {
  return LISTA_CON_O.format(opciones);
}

// ["lunes", "jueves"] pasa a "lunes y jueves"
export function unirConY(partes: string[]) {
  return LISTA_CON_Y.format(partes);
}

export function escribirSerie({ pesoKg, repeticiones }: Serie) {
  return pesoKg === null
    ? plural(repeticiones, "rep")
    : `${escribirNumero(pesoKg)} kg × ${repeticiones}`;
}

// "102,5 × 10", donde ya se sabe que son kilos
export function escribirMarca({ pesoKg, repeticiones }: Serie) {
  return pesoKg === null ? plural(repeticiones, "rep") : `${escribirNumero(pesoKg)} × ${repeticiones}`;
}

export function escribirReps({ repsMin, repsMax }: Objetivo, union = " a ") {
  return repsMin === repsMax ? `${repsMin}` : `${repsMin}${union}${repsMax}`;
}

// "3 × 8–12"
export function escribirMeta(objetivo: Objetivo) {
  return `${objetivo.series} × ${escribirReps(objetivo, "–")}`;
}

// "3 series de 8 a 12"
export function escribirObjetivo(ejercicio: EjercicioPlaneado) {
  return `${plural(ejercicio.series, "serie")} de ${escribirReps(ejercicio)}`;
}

// "5 ejercicios, 16 series"
export function resumirPlan(ejercicios: Objetivo[]) {
  if (ejercicios.length === 0) return "Sin ejercicios";
  const series = ejercicios.reduce((suma, ejercicio) => suma + ejercicio.series, 0);
  return `${plural(ejercicios.length, "ejercicio")}, ${plural(series, "serie")}`;
}

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const LETRAS = ["D", "L", "M", "Mi", "J", "V", "S"];
const MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

// De 1 a 7, como en la base: 1 da "lunes"
export function nombreDelDia(diaSemana: number) {
  return DIAS[diaSemana % 7];
}

export const LETRAS_DE_LA_SEMANA = [1, 2, 3, 4, 5, 6, 7].map((diaSemana) => LETRAS[diaSemana % 7]);

// Un día como "2027-01-28" no tiene hora ni zona. JavaScript lo lee en UTC, así que
// también hay que pedirle las partes en UTC: en hora de Bogotá saldría el día anterior.
export function partesDelDia(fecha: string) {
  const dia = new Date(fecha);
  return {
    nombre: DIAS[dia.getUTCDay()],
    letra: LETRAS[dia.getUTCDay()],
    numero: dia.getUTCDate(),
    mes: MESES[dia.getUTCMonth()],
  };
}

export function conMayuscula(texto: string) {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

// "jueves 28 de enero". Si no es del mismo año que hoy, también lo dice.
export function escribirFecha(fecha: string, hoy = fecha) {
  const [ano] = fecha.split("-");
  return `${escribirDia(fecha)} de ${partesDelDia(fecha).mes}${hoy.startsWith(ano) ? "" : ` de ${ano}`}`;
}

// "jueves 28", cuando ya se sabe de qué mes
export function escribirDia(fecha: string) {
  const { nombre, numero } = partesDelDia(fecha);
  return `${nombre} ${numero}`;
}

// "2027-01" pasa a "Enero de 2027"
export function escribirMes(mes: string) {
  return `${conMayuscula(partesDelDia(mes).mes)} de ${mes.slice(0, 4)}`;
}

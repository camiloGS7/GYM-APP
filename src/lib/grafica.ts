import { mesDe, sumarMeses, type Fecha } from "./fechas";
import { partesDelDia, redondear } from "./formato";

// Las cuentas de una gráfica de línea. Las posiciones van de 0 a 100, así que sirve para cualquier tamaño.

// "Techo" y "piso" son redondos y los datos caben entre los dos. No empieza en cero: 2,5 kg más no se notarían.
export type Escala = { piso: number; techo: number; marcas: number[] };

type OpcionesDeEscala = { tramos?: number; enteros?: boolean };

export function escalaDe(valores: number[], { tramos = 4, enteros = false }: OpcionesDeEscala = {}): Escala {
  const [minimo, maximo] = [Math.min(...valores), Math.max(...valores)];
  if (minimo === maximo) return escalaDe([minimo - 1, maximo + 1], { tramos: 2 }); // la línea queda en el medio
  const piso = (paso: number) => Math.floor(redondear(minimo / paso));
  const techo = (paso: number) => Math.ceil(redondear(maximo / paso));
  const paso = PASOS.find((uno) => (uno >= 1 || !enteros) && techo(uno) - piso(uno) <= tramos) ?? PASOS.at(-1)!;
  const marcas = Array.from({ length: techo(paso) - piso(paso) + 1 }, (_, i) => redondear((piso(paso) + i) * paso));
  return { piso: marcas[0], techo: marcas.at(-1)!, marcas };
}

const PASOS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];

export function alturaEn({ piso, techo }: Escala, valor: number) {
  return ((valor - piso) / (techo - piso)) * 100;
}

export type Tiempo = { desde: Fecha; hasta: Fecha };

// De la primera fecha a la última
export function abarcar(fechas: Fecha[]): Tiempo {
  const enOrden = fechas.toSorted();
  return { desde: enOrden[0], hasta: enOrden.at(-1)! };
}

const dias = (desde: Fecha, hasta: Fecha) => (Date.parse(hasta) - Date.parse(desde)) / 86_400_000;

// Los días en que no hay nada también ocupan su sitio: así se nota si dejaste de ir una semana.
export function lugarEn({ desde, hasta }: Tiempo, fecha: Fecha) {
  return desde === hasta ? 50 : (dias(desde, fecha) / dias(desde, hasta)) * 100;
}

// Qué fechas escribir debajo. En unas semanas, la primera y la última; con más tiempo, los meses.
export function fechasDelEje(tiempo: Tiempo): { lugar: number; texto: string }[] {
  const meses: Fecha[] = [];
  for (let mes = sumarMeses(mesDe(tiempo.desde), 1); `${mes}-01` <= tiempo.hasta; mes = sumarMeses(mes, 1)) {
    meses.push(`${mes}-01`);
  }
  if (meses.length < 2) {
    return [tiempo.desde, tiempo.hasta].map((fecha) => ({ lugar: lugarEn(tiempo, fecha), texto: diaYMes(fecha) }));
  }
  const cada = Math.ceil(meses.length / 5); // más no caben en el teléfono
  return meses
    .filter((_, i) => i % cada === 0)
    .map((fecha) => ({ lugar: lugarEn(tiempo, fecha), texto: mesCorto(fecha) }))
    .filter(({ lugar }) => lugar <= 94); // pegado al borde se saldría
}

const mesCorto = (fecha: Fecha) => partesDelDia(fecha).mes.slice(0, 3);
const diaYMes = (fecha: Fecha) => `${partesDelDia(fecha).numero} ${mesCorto(fecha)}`;

// "lun 28 dic"
export function fechaCorta(fecha: Fecha) {
  return `${partesDelDia(fecha).nombre.slice(0, 3)} ${diaYMes(fecha)}`;
}

// El punto más cercano a donde tocaste. Entre dos iguales, el último.
export function masCercano(tiempo: Tiempo, fechas: Fecha[], lugar: number) {
  const lejos = (i: number) => Math.abs(lugarEn(tiempo, fechas[i]) - lugar);
  return fechas.reduce((mejor, _, i) => (lejos(i) <= lejos(mejor) ? i : mejor), 0);
}

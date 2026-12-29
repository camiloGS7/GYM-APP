// Tu catálogo de ejercicios

// En el orden en que se muestran. Los nombres sin tilde son los que guarda la base.
export const GRUPOS = {
  pecho: "Pecho",
  espalda: "Espalda",
  hombro: "Hombro",
  biceps: "Bíceps",
  triceps: "Tríceps",
  cuadriceps: "Cuádriceps",
  femoral: "Femoral",
  gluteo: "Glúteo",
  pantorrilla: "Pantorrilla",
  abdomen: "Abdomen",
};

export type Grupo = keyof typeof GRUPOS;
export const LISTA_GRUPOS = Object.keys(GRUPOS) as Grupo[];

// Cuánto puede cambiar el peso con cada toque de − y +
export const SALTOS_KG = [0.5, 1, 1.25, 2, 2.5, 5, 10];

export const LARGO_NOMBRE = 60;
export const LARGO_NOTA = 200;

// Lo que escribes en el formulario
export type DatosEjercicio = {
  nombre: string;
  grupo: Grupo | null; // null: todavía no lo eliges
  usaPeso: boolean;
  saltoKg: number;
  nota: string;
};

export type Ejercicio = DatosEjercicio & {
  id: string;
  grupo: Grupo;
  archivado: boolean;
  esEjemplo: boolean;
  ultimo: { pesoKg: number | null } | null; // la última vez que lo hiciste; null: nunca
};

export type ErrorEjercicio = { campo: "nombre" | "grupo"; mensaje: string };

export const NOMBRE_REPETIDO: ErrorEjercicio = {
  campo: "nombre",
  mensaje: "Ya tienes un ejercicio con ese nombre.",
};

// Quita los espacios que sobran. "Press  militar " y "Press militar" son el mismo nombre.
export function limpiar(texto: string) {
  return texto.trim().replace(/\s+/g, " ");
}

// Lo que falta o está mal, o null si se puede guardar. "id" es el que estás editando.
export function revisarEjercicio(datos: DatosEjercicio, catalogo: Ejercicio[], id?: string): ErrorEjercicio | null {
  const nombre = limpiar(datos.nombre);
  if (!nombre) return { campo: "nombre", mensaje: "Escribe el nombre del ejercicio." };

  const igual = catalogo.find((otro) => otro.id !== id && otro.nombre.toLowerCase() === nombre.toLowerCase());
  if (igual?.archivado) {
    return { campo: "nombre", mensaje: "Ya tienes uno archivado con ese nombre. Puedes recuperarlo en Ejercicios." };
  }
  if (igual) return NOMBRE_REPETIDO;
  if (!datos.grupo) return { campo: "grupo", mensaje: "Elige el músculo principal." };
  return null;
}

// Por músculo y, dentro de cada uno, por nombre. Los músculos de "primero" van arriba.
export function ordenar<Uno extends Pick<Ejercicio, "nombre" | "grupo">>(ejercicios: Uno[], primero: Grupo[] = []) {
  const lugar = ({ grupo }: Uno) => LISTA_GRUPOS.indexOf(grupo) - (primero.includes(grupo) ? LISTA_GRUPOS.length : 0);
  return ejercicios.toSorted((a, b) => lugar(a) - lugar(b) || a.nombre.localeCompare(b.nombre, "es"));
}

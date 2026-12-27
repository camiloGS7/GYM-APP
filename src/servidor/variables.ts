// Las variables de entorno sin las que la app no funciona, y cómo se reconoce un valor que sirve.
const SIRVE = {
  DATABASE_URL: (valor: string) => URL.canParse(valor),
  BETTER_AUTH_SECRET: (valor: string) => valor.length >= 32,
};

type Variable = keyof typeof SIRVE;

// El valor, o nada si falta o está mal escrito.
export function variable(nombre: Variable) {
  const valor = process.env[nombre] ?? "";
  return SIRVE[nombre](valor) ? valor : undefined;
}

// Las que faltan o están mal escritas. Da solo los nombres, porque los valores son secretos.
export function variablesPorPoner() {
  return (Object.keys(SIRVE) as Variable[]).filter((nombre) => !variable(nombre));
}

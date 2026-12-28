import { useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

// Lo que dice la dirección después de "?". Cuando te vas, la pantalla queda montada y escondida, pero la dirección
// ya es de otra: aquí conserva la suya, para que lo que escribías siga en su sitio al volver.
export function useParametro(ruta: string, nombre: string) {
  const estasAqui = usePathname() === ruta;
  const actual = useSearchParams().get(nombre);
  const [suyo, setSuyo] = useState(actual);
  if (estasAqui && suyo !== actual) setSuyo(actual);
  return suyo;
}

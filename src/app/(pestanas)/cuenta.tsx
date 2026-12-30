"use client";

import { Fragment, useEffect, type ReactNode } from "react";
import { useLector, useMemoria } from "./memoria";

// Avisa a la memoria de quién es la sesión, en cualquier pantalla en que abras la app. Así, lo que quedó sin
// guardar se envía aunque no pases por Hoy.
export function Cuenta({ id }: { id: string }) {
  const lector = useLector();
  useEffect(() => lector.reconocer(id), [lector, id]);
  return null;
}

// React no toca lo que el servidor todavía está escribiendo: espera a que termine. Si en este navegador ya había algo
// tuyo, la llave cambia y las pantallas se dibujan de nuevo desde aquí, con la copia. La primera vez no cambia.
export function Pantallas({ children }: { children: ReactNode }) {
  const { recordada } = useMemoria();
  return <Fragment key={recordada}>{children}</Fragment>;
}

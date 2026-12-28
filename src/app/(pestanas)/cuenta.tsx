"use client";

import { useEffect } from "react";
import { useEntrar } from "./memoria";

// Avisa a la memoria de quién es la sesión, en cualquier pantalla en que abras la app. Así, lo que quedó sin
// guardar se envía aunque no pases por Hoy.
export function Cuenta({ id }: { id: string }) {
  const entrar = useEntrar();
  useEffect(() => entrar(id), [entrar, id]);
  return null;
}

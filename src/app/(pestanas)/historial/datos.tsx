"use client";

import { createContext, use, type ReactNode } from "react";
import { conEnCurso, type Historial } from "@/lib/historial";
import { useMemoria } from "../memoria";

const Contexto = createContext<Promise<Historial> | null>(null);

// El calendario y el día que abras usan una misma lectura de la base.
export function ProveedorHistorial({ datos, children }: { datos: Promise<Historial>; children: ReactNode }) {
  return <Contexto value={datos}>{children}</Contexto>;
}

// Espera los datos, así que quien lo use va dentro de un <Suspense>. Lo que llevas en este navegador va por
// delante de lo que llegó de la base.
export function useHistorial() {
  const datos = use(Contexto);
  if (!datos) throw new Error("useHistorial necesita estar dentro de ProveedorHistorial");
  const historial = use(datos);
  const { enCurso, cola } = useMemoria();
  return conEnCurso(historial, enCurso, cola);
}

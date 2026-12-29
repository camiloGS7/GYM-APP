"use client";

import { createContext, use, type ReactNode } from "react";
import type { AjustesAgua } from "@/lib/agua";
import type { AjustesAvisos } from "@/lib/avisos";
import type { Ejercicio } from "@/lib/ejercicios";
import type { Dia } from "@/lib/rutina";

export type Ajustes = {
  semana: Dia[]; // de lunes a domingo
  catalogo: Ejercicio[]; // con los archivados
  sinRutina: boolean; // todavía no guardas ningún día
  esEjemplo: boolean;
  desdeManana: boolean; // hoy ya entrenaste, así que lo que cambies vale desde mañana
  agua: AjustesAgua;
  avisos: Promise<Avisos>; // llega después, para que las demás pantallas no la esperen
};

export type Avisos = {
  ajustes: AjustesAvisos;
  activo: boolean; // a este navegador le llegan
  clave: string; // la pública: el navegador solo acepta los avisos firmados con su pareja
};

const Contexto = createContext<Promise<Ajustes> | null>(null);

// Todas las pantallas de Ajustes usan una misma lectura de la base: ir de una a otra no la repite.
export function ProveedorAjustes({ datos, children }: { datos: Promise<Ajustes>; children: ReactNode }) {
  return <Contexto value={datos}>{children}</Contexto>;
}

// Espera los datos. Quien lo use va dentro de un <Suspense>, que muestra otra cosa mientras llegan.
export function useAjustes() {
  const datos = use(Contexto);
  if (!datos) throw new Error("useAjustes necesita estar dentro de ProveedorAjustes");
  return use(datos);
}

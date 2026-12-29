"use client";

import { useEffect } from "react";
import { activarAvisos } from "./ajustes/acciones";
import { direccionActual, leerPermiso, suscribir } from "./navegador-avisos";

// No dibuja nada. La dirección a la que llegan los avisos caduca, y nadie se entera: solo dejan de llegar. Al abrir la
// app le pregunta al servidor si todavía sirve y, si no, pide otra sin molestarte.
export function RenovarAvisos() {
  useEffect(() => {
    if (leerPermiso() === "concedido") renovar().catch(() => {}); // la próxima vez que abras la app lo intenta otra vez
  }, []);
  return null;
}

async function renovar() {
  const respuesta = await fetch("/api/avisos", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint: await direccionActual() }),
  });
  const clave: string | null = await respuesta.json();
  if (clave) await activarAvisos(await suscribir(clave));
}

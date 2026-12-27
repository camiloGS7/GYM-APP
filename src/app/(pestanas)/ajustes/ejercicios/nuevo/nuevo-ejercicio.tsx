"use client";

import { useMemoria } from "../../../memoria";
import { Formulario } from "../formulario";

const CATALOGO = "/ajustes/ejercicios";

export function NuevoEjercicio() {
  const { despachar } = useMemoria();
  return (
    <Formulario
      titulo="Nuevo ejercicio"
      volverA={CATALOGO}
      alGuardar={(_, nombre) => despachar({ tipo: "guardado", aviso: { ruta: CATALOGO, texto: `Creaste ${nombre}.` } })}
    />
  );
}

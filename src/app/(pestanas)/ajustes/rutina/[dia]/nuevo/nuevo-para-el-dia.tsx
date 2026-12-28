"use client";

import { useState } from "react";
import { nombreDelDia } from "@/lib/formato";
import { objetivoInicial, RUTAS, type Objetivo } from "@/lib/rutina";
import estilos from "../../../../secciones.module.css";
import { Formulario } from "../../../ejercicios/formulario";
import { CamposObjetivo } from "../../objetivo";
import { useDia } from "../../usar-dia";

const INICIAL = objetivoInicial([], "");

// Crea un ejercicio y lo añade al día que estabas editando. El ejercicio queda guardado de una vez;
// el día sigue siendo un borrador hasta que toques "Guardar cambios".
export function NuevoParaElDia({ diaSemana }: { diaSemana: number }) {
  const { ahora, cambiar } = useDia(diaSemana);
  const [objetivo, setObjetivo] = useState<Objetivo>(INICIAL);
  const dia = nombreDelDia(diaSemana);

  return (
    <Formulario
      titulo="Nuevo ejercicio"
      volverA={`/ajustes/rutina/${RUTAS[diaSemana - 1]}`}
      alGuardar={(ejercicioId) => {
        cambiar({ esDescanso: false, ejercicios: [...ahora.ejercicios, { ejercicioId, ...objetivo }] });
        setObjetivo(INICIAL);
      }}
      series={
        <section>
          <h2 className={estilos.grupo}>
            {ahora.nombre.trim() ? `En ${ahora.nombre.trim()} del ${dia}` : `Para el ${dia}`}
          </h2>
          <div className={estilos.lista}>
            <CamposObjetivo objetivo={objetivo} alCambiar={(parte) => setObjetivo({ ...objetivo, ...parte })} />
          </div>
        </section>
      }
    />
  );
}

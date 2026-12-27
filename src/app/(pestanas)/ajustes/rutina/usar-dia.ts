"use client";

import { comoSeGuarda, mismoDia, ponerAlDia, type Dia } from "@/lib/rutina";
import { useMemoria } from "../../memoria";
import { useAjustes } from "../datos";

// Un día de la rutina como está guardado ("antes") y como lo vas dejando ("ahora")
export function useDia(diaSemana: number) {
  const { semana, catalogo } = useAjustes();
  const { borradores, despachar } = useMemoria();
  const guardado = semana[diaSemana - 1];
  const borrador = borradores.find(({ ahora }) => ahora.diaSemana === diaSemana);
  const { antes, ahora: editado } = ponerAlDia(borrador ?? { antes: guardado, ahora: guardado }, guardado);

  // Uno que acabas de agregar pudo archivarse en otro dispositivo.
  const disponibles = new Map(catalogo.filter(({ archivado }) => !archivado).map((ejercicio) => [ejercicio.id, ejercicio]));
  const ahora = { ...editado, ejercicios: editado.ejercicios.filter(({ ejercicioId }) => disponibles.has(ejercicioId)) };

  return {
    borrador,
    antes,
    ahora,
    hayCambios: !mismoDia(antes, comoSeGuarda(ahora)),
    ejercicioDe: (id: string) => disponibles.get(id)!,
    cambiar: (parte: Partial<Dia>) => despachar({ tipo: "editar", borrador: { antes, ahora: { ...ahora, ...parte } } }),
    descartar: () => despachar({ tipo: "descartar", diaSemana }),
  };
}

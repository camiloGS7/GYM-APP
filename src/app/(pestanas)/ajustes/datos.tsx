"use client";

import { useCallback, type ReactNode } from "react";
import { useSelectedLayoutSegment } from "next/navigation";
import type { Ajustes } from "@/lib/copias";
import { Llegada, useCopia } from "../llegada";

// Todas las pantallas de Ajustes usan una misma lectura de la base: ir de una a otra no la repite.
export function ProveedorAjustes({ datos, children }: { datos: Promise<Ajustes>; children: ReactNode }) {
  const exportando = useSelectedLayoutSegment() === "exportar"; // lo que se exporta solo llega con la página
  return (
    <Llegada lectura="ajustes" datos={datos} necesitaPagina={useCallback(() => exportando, [exportando])}>
      {children}
    </Llegada>
  );
}

export const useAjustes = () => useCopia("ajustes");

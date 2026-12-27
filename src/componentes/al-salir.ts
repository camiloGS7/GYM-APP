import { useEffectEvent, useLayoutEffect } from "react";

// Al salir de una pantalla, Next.js la deja montada pero escondida, con todo su estado, para que
// volver sea inmediato. Esto limpia lo que no debería seguir ahí: una hoja abierta, un error que ya pasó.
export function useAlSalir(limpiar: () => void) {
  const alSalir = useEffectEvent(limpiar);
  useLayoutEffect(() => () => alSalir(), []);
}

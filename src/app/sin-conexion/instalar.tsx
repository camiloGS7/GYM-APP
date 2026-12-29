"use client";

import { useEffect } from "react";

// Instala el service worker, que deja abrir la app sin señal. En desarrollo no: el código cambia a cada rato y
// mostraría uno viejo.
export function InstalarSinConexion() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register(new URL("./service-worker.ts", import.meta.url), { scope: "/", updateViaCache: "none" })
      .catch(() => {}); // la app funciona igual, pero necesita señal para abrir

    // Lo que falta por enviar solo está aquí. En la app instalada, pide que el sistema no lo borre al liberar espacio.
    if (window.matchMedia("(display-mode: standalone)").matches) navigator.storage?.persist?.();
  }, []);
  return null;
}

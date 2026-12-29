import { useSyncExternalStore } from "react";
import type { Suscripcion } from "@/lib/avisos";

// Los avisos vistos desde el navegador: si deja mostrarlos, y la dirección que da para recibirlos.

export type Permiso =
  | "por pedir"
  | "concedido"
  | "bloqueado"
  | "sin instalar" // en el iPhone solo llegan a la app instalada
  | "sin soporte";

export function leerPermiso(): Permiso {
  if ("serviceWorker" in navigator && "PushManager" in window && "Notification" in window) {
    return ({ default: "por pedir", granted: "concedido", denied: "bloqueado" } as const)[Notification.permission];
  }
  // Esto solo lo tiene Safari: dice si abriste la app desde su icono.
  const { standalone } = navigator as Navigator & { standalone?: boolean };
  return standalone === false ? "sin instalar" : "sin soporte";
}

// El permiso también se cambia en los ajustes del teléfono: al volver a la app se mira otra vez.
function alVolver(mirar: () => void) {
  document.addEventListener("visibilitychange", mirar);
  window.addEventListener("focus", mirar);
  return () => {
    document.removeEventListener("visibilitychange", mirar);
    window.removeEventListener("focus", mirar);
  };
}

// Null mientras no se sabe: el servidor dibuja la pantalla sin conocer el navegador.
export const usePermiso = () => useSyncExternalStore(alVolver, leerPermiso, () => null);

// Quien recibe los avisos es el service worker. La primera vez que abres la app todavía se está instalando.
async function buzon() {
  const limite = new Promise<never>((_, rechazar) => {
    setTimeout(() => rechazar(new Error("El service worker no está instalado.")), 10_000);
  });
  return (await Promise.race([navigator.serviceWorker.ready, limite])).pushManager;
}

export async function direccionActual() {
  return (await (await buzon()).getSubscription())?.endpoint ?? null;
}

// Le pide al navegador una dirección nueva. La que hubiera ya no sirve, o es de otra clave.
export async function suscribir(clave: string): Promise<Suscripcion> {
  await cancelar();
  const nueva = await (await buzon()).subscribe({ userVisibleOnly: true, applicationServerKey: clave });
  const { p256dh, auth } = nueva.toJSON().keys!;
  return { endpoint: nueva.endpoint, p256dh, auth, origen: window.location.origin };
}

export async function cancelar() {
  await (await (await buzon()).getSubscription())?.unsubscribe();
}

/// <reference lib="webworker" />

// Un service worker corre en el navegador, aparte de la página: por él pasa todo lo que la app pide, y puede trabajar
// con la app cerrada. Este hace dos cosas:
// - Cuando el servidor no responde, abre "/sin-conexion" en lugar de la página de error del navegador. Guarda esa
//   pantalla y sus archivos, que son iguales para todos. Nada tuyo: eso lo copia la app, no él.
// - Cuando llega un aviso, lo muestra.

declare const self: ServiceWorkerGlobalScope;
export {}; // con esto, "self" es el de este archivo y no el de las páginas

const PANTALLA = "/sin-conexion";
const COPIA = "sin-conexion";
const ESPERA = 2_000; // con barras pero sin datos, la señal no falla: solo no llega nada

// Lo que responde el hosting mientras la app no está corriendo, por ejemplo al publicar otra versión
const APAGADA = [502, 503, 504];

self.addEventListener("install", (evento) => {
  self.skipWaiting(); // sin esperar a que cierres la app
  evento.waitUntil(ponerAlDia());
});

self.addEventListener("activate", (evento) => {
  // Encender este programa toma un momento. Así, el navegador va pidiendo la página mientras tanto.
  evento.waitUntil(Promise.all([self.clients.claim(), self.registration.navigationPreload?.enable()]));
});

self.addEventListener("fetch", (evento) => {
  const { method, mode, url } = evento.request;
  const { origin, pathname } = new URL(url);
  if (method !== "GET" || origin !== self.location.origin) return;
  // "/salud" se abre para saber qué le pasa al servidor: que se vea lo que respondió.
  if (mode === "navigate" && pathname !== "/salud") evento.respondWith(abrir(evento));
  if (pathname.startsWith("/_next/static/")) evento.respondWith(leerArchivo(evento.request));
});

// En el iPhone el sistema muestra los avisos sin despertar a este programa. Los demás navegadores se los entregan a él.
self.addEventListener("push", (evento) => {
  const { title, ...opciones } = evento.data!.json().notification;
  evento.waitUntil(self.registration.showNotification(title, { ...opciones, icon: "/icono-192.png" }));
});

self.addEventListener("notificationclick", (evento) => {
  evento.notification.close();
  evento.waitUntil(volverALaApp());
});

// Si ya está abierta, la trae al frente como la dejaste.
async function volverALaApp() {
  const [abierta] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  await (abierta ? abierta.focus() : self.clients.openWindow("/"));
}

async function abrir(evento: FetchEvent): Promise<Response> {
  const red = pedir(evento);
  const limite = new Promise<null>((resolver) => setTimeout(resolver, ESPERA, null));
  const respuesta = await Promise.race([red.catch(() => null), limite]);
  if (respuesta && !APAGADA.includes(respuesta.status)) {
    evento.waitUntil(ponerAlDia().catch(() => {})); // si no se puede, queda la que había
    return respuesta;
  }
  return (await caches.match(PANTALLA)) ?? red;
}

async function pedir({ preloadResponse, request }: FetchEvent): Promise<Response> {
  return (await preloadResponse) ?? fetch(request);
}

// El nombre de estos archivos cambia con su contenido, así que una copia nunca está vieja.
async function leerArchivo(peticion: Request) {
  return (await caches.match(peticion)) ?? fetch(peticion);
}

// Cada versión de la app trae otra pantalla con otros archivos. Los baja primero y cambia la pantalla de última: si la
// señal se corta a la mitad, sigue sirviendo la que había. De a una vez, para que dos no se borren lo que bajaron.
function ponerAlDia() {
  return navigator.locks.request(COPIA, async () => {
    const publicada = await fetch(PANTALLA, { cache: "no-store" });
    if (!publicada.ok) throw new Error(`${PANTALLA} respondió ${publicada.status}`);
    const html = await publicada.clone().text();
    const copia = await caches.open(COPIA);
    const guardada = await copia.match(PANTALLA);
    if (guardada && (await guardada.text()) === html) return;

    const archivos = new Set(html.match(/\/_next\/static\/[\w.~/-]+/g));
    await copia.addAll([...archivos]);
    await copia.put(PANTALLA, publicada);
    for (const peticion of await copia.keys()) {
      const { pathname } = new URL(peticion.url);
      if (pathname !== PANTALLA && !archivos.has(pathname)) await copia.delete(peticion);
    }
  });
}

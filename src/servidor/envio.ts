import "server-only";
import { createECDH, hkdfSync } from "node:crypto";
import { setTimeout as esperar } from "node:timers/promises";
import { getVapidHeaders, sendNotification, WebPushError } from "web-push";
import type { Aviso, Suscripcion, Tipo } from "@/lib/avisos";
import { secreto } from "./auth";

// Entrega un aviso al servicio del navegador: Apple, Google, Microsoft o Mozilla. Él lo lleva hasta el dispositivo.

export type Mensaje = Aviso & { tipo: Tipo | "prueba"; vence: Date };

// "caducado": esa dirección ya no existe, hay que pedirle otra al navegador
export type Resultado = "enviado" | "caducado" | "fallo";

const SEGUNDO = 1_000;
const HORA = 60 * 60 * SEGUNDO;

// Con la clave privada firmamos cada envío. La pública se la lleva el navegador al darte permiso, y desde ahí solo
// acepta avisos firmados por este servidor. Las dos salen del secreto de las sesiones: no hay otra que guardar.
function claves() {
  const privada = Buffer.from(hkdfSync("sha256", secreto(), "", "avisos", 32));
  const par = createECDH("prime256v1");
  par.setPrivateKey(privada);
  return { publica: par.getPublicKey("base64url"), privada: privada.toString("base64url") };
}

export const clavePublica = () => claves().publica;

// Una firma sirve 12 horas, y Apple pide no hacer más de una por hora: se repite la misma durante 6.
const firmas = new Map<string, { firma: string; hasta: number }>();

function firmar({ endpoint, origen }: Suscripcion) {
  const servicio = new URL(endpoint).origin;
  // Con qué dirección nos presentamos. Apple no acepta la de tu computador.
  const contacto = origen.startsWith("https:") ? origen : "https://example.com";
  const cual = `${servicio} ${contacto}`;
  const guardada = firmas.get(cual);
  if (guardada && guardada.hasta > Date.now()) return guardada.firma;
  const { publica, privada } = claves();
  const { Authorization: firma } = getVapidHeaders(servicio, contacto, publica, privada, "aes128gcm");
  firmas.set(cual, { firma, hasta: Date.now() + 6 * HORA });
  return firma;
}

export async function enviar(suscripcion: Suscripcion, { titulo, texto, tipo, vence }: Mensaje): Promise<Resultado> {
  const { endpoint, p256dh, auth, origen } = suscripcion;
  // Safari lo entiende y lo muestra solo. Los demás navegadores se lo pasan a nuestro service worker.
  const mensaje = JSON.stringify({
    web_push: 8030,
    notification: { title: titulo, body: texto, lang: "es", tag: tipo, renotify: true, navigate: `${origen}/` },
  });
  // Si el servicio está ocupado o se corta la red, insiste. En una prueba estás mirando: mejor decírtelo ya.
  const esperas = tipo === "prueba" ? [] : [2 * SEGUNDO, 10 * SEGUNDO];

  for (;;) {
    try {
      await sendNotification({ endpoint, keys: { p256dh, auth } }, mensaje, {
        headers: { Authorization: firmar(suscripcion) },
        TTL: Math.max(0, Math.round((vence.getTime() - Date.now()) / SEGUNDO)), // después ya no lo entrega
        topic: tipo, // si hay otro igual sin entregar, lo reemplaza
        urgency: "high",
        timeout: 10 * SEGUNDO,
      });
      return "enviado";
    } catch (error) {
      const estado = error instanceof WebPushError ? error.statusCode : null; // null: no hubo respuesta
      if (estado === 404 || estado === 410) return "caducado";
      const pasajero = estado === null || estado === 429 || estado >= 500;
      const espera = esperas.shift();
      if (!pasajero || espera === undefined) {
        const motivo = error instanceof WebPushError ? `${error.statusCode} ${error.body}` : String(error);
        console.error(`No se pudo enviar un aviso por ${new URL(endpoint).hostname}: ${motivo}`); // sin la dirección
        return "fallo";
      }
      await esperar(espera);
    }
  }
}

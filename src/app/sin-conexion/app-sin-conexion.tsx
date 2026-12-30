"use client";

import { useEffect, type MouseEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { EstadoVacio } from "@/componentes/estado-vacio";
import { Navegacion } from "@/componentes/navegacion";
import type { Memoria } from "@/lib/memoria";
import { Catalogo } from "../(pestanas)/ajustes/ejercicios/catalogo";
import { Marco as MarcoAjustes } from "../(pestanas)/ajustes/marco";
import { Semana } from "../(pestanas)/ajustes/rutina/semana";
import { AvisoDeCopia } from "../(pestanas)/aviso";
import { EntrenamientoAbierto } from "../(pestanas)/entrenamiento/entrenamiento-abierto";
import { Marco as MarcoHistorial } from "../(pestanas)/historial/marco";
import { HoyEnCurso } from "../(pestanas)/hoy-en-curso";
import estilos from "../(pestanas)/layout.module.css";
import { useLector, useMemoria } from "../(pestanas)/memoria";
import { PantallaProgreso } from "../(pestanas)/progreso/pantalla-progreso";

const CADA = 3_000;
const PRONTO = 1_000; // la mitad de lo que espera el service worker: si tarda más, la app tampoco alcanza a abrir

// La app con lo que hay copiado en este navegador, sin pedirle nada al servidor: puedes entrenar y mirar lo demás.
// Cuando vuelve la conexión, la app de verdad toma su lugar.
export function AppSinConexion() {
  const { respuesta, cuaderno, copias, despachar } = useMemoria();
  const lector = useLector();
  const ruta = usePathname(); // la que pediste, no "/sin-conexion"
  const entrenando = ruta === "/entrenamiento" && Boolean(cuaderno);
  const sinRed = respuesta === "sinRed";
  const volvio = respuesta === "llego";

  useEffect(() => {
    if (!sinRed) return;
    let vigente = true;
    async function preguntar() {
      if (document.hidden || !navigator.onLine || !(await hayConexion())) return;
      if (entrenando) await lector.actualizar("hoy");
      if (vigente) despachar({ tipo: "hayRed" });
    }
    preguntar(); // puede que la señal solo haya tardado
    const cada = setInterval(preguntar, CADA);
    window.addEventListener("online", preguntar);
    document.addEventListener("visibilitychange", preguntar);
    return () => {
      vigente = false;
      clearInterval(cada);
      window.removeEventListener("online", preguntar);
      document.removeEventListener("visibilitychange", preguntar);
    };
  }, [sinRed, entrenando, lector, despachar]);

  // Si estás entrenando no te interrumpe: espera a que salgas de esa pantalla.
  useEffect(() => {
    if (!volvio || entrenando) return;
    if (ruta === "/sin-conexion") window.location.replace("/");
    else window.location.reload();
  }, [volvio, entrenando, ruta]);

  // Atrás puede llevar a una pantalla que abriste con señal, y Next.js se la pediría al servidor. O traer esta como la
  // dejaste, sin lo que hiciste después en la otra. En los dos casos se carga de nuevo.
  useEffect(() => {
    const alVolver = () => window.location.reload();
    const alMostrar = ({ persisted }: PageTransitionEvent) => persisted && alVolver();
    window.addEventListener("popstate", alVolver);
    window.addEventListener("pageshow", alMostrar);
    return () => {
      window.removeEventListener("popstate", alVolver);
      window.removeEventListener("pageshow", alMostrar);
    };
  }, []);

  // Next.js también le pediría al servidor lo que abre un enlace. Aquí basta con cambiar la dirección, y "usePathname"
  // se entera. No la suma al historial: la app de verdad no sabría volver a ella.
  function alTocar(evento: MouseEvent) {
    const enlace = (evento.target as Element).closest("a");
    if (!enlace || evento.metaKey || evento.ctrlKey || evento.shiftKey) return;
    evento.preventDefault();
    window.history.replaceState(null, "", enlace.href);
    window.scrollTo(0, 0);
  }

  if (respuesta === "espera") return null; // todavía no ha leído lo que hay en este navegador
  const hayCopia = Boolean(cuaderno || copias.historial || copias.progreso || copias.ajustes);
  return (
    <div className={estilos.marco} onClickCapture={alTocar}>
      {pantallaDe(ruta, { cuaderno, copias }) ?? (!volvio && <NecesitaConexion hayCopia={hayCopia} />)}
      {hayCopia && <Navegacion />}
    </div>
  );
}

// Las que caben en la copia. Un día del Historial no está, y las que son para cambiar algo no servirían.
function pantallaDe(ruta: string, { cuaderno, copias }: Pick<Memoria, "cuaderno" | "copias">) {
  if (cuaderno && ruta === "/") return <HoyEnCurso llegado={cuaderno} />;
  if (cuaderno && ruta === "/entrenamiento") return <EntrenamientoAbierto />;
  if (copias.progreso && ruta === "/progreso") return <PantallaProgreso />;
  if (copias.historial && ruta === "/historial") {
    return (
      <MarcoHistorial>
        <p className="apoyo">Aquí verás las series de cada día cuando vuelva la conexión.</p>
      </MarcoHistorial>
    );
  }
  if (copias.ajustes && ruta === "/ajustes") {
    return (
      <MarcoAjustes>
        <Semana Titulo="h2" />
      </MarcoAjustes>
    );
  }
  const Lista = { "/ajustes/rutina": Semana, "/ajustes/ejercicios": Catalogo }[ruta];
  if (!copias.ajustes || !Lista) return null;
  return (
    <main className="pantalla">
      <AvisoDeCopia />
      <Lista />
    </main>
  );
}

async function hayConexion() {
  try {
    return (await fetch("/salud", { cache: "no-store", signal: AbortSignal.timeout(PRONTO) })).ok;
  } catch {
    return false;
  }
}

// Las demás. O ninguna, si nadie ha entrado en este navegador.
function NecesitaConexion({ hayCopia }: { hayCopia: boolean }) {
  return (
    <main className="pantalla">
      <h1>Sin conexión</h1>
      {hayCopia ? (
        <EstadoVacio
          icono="sinRed"
          titulo="Esta pantalla necesita conexión"
          accion={
            <Link href="/" className="boton pulsable">
              Ir a Hoy
            </Link>
          }
        >
          Se abrirá sola cuando vuelva. Mientras tanto puedes entrenar: lo que anotes queda guardado aquí.
        </EstadoVacio>
      ) : (
        <EstadoVacio
          icono="sinRed"
          titulo="No se pudo abrir la app"
          accion={
            <button type="button" className="boton pulsable" onClick={() => window.location.reload()}>
              Intentar de nuevo
            </button>
          }
        >
          Se abrirá sola cuando vuelva la conexión.
        </EstadoVacio>
      )}
    </main>
  );
}

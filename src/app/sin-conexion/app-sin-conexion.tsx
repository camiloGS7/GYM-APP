"use client";

import { useEffect, type MouseEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { EstadoVacio } from "@/componentes/estado-vacio";
import { Navegacion } from "@/componentes/navegacion";
import { EntrenamientoAbierto } from "../(pestanas)/entrenamiento/entrenamiento-abierto";
import { pedirCuaderno } from "../(pestanas)/envios";
import { HoyEnCurso } from "../(pestanas)/hoy-en-curso";
import estilos from "../(pestanas)/layout.module.css";
import { useMemoria } from "../(pestanas)/memoria";

const CADA = 3_000;
const PRONTO = 2_000; // la mitad de lo que espera el service worker: si tarda más, la app tampoco alcanza a abrir

// Hoy y Entrenamiento con lo que hay copiado en este navegador, sin pedirle nada al servidor. Cuando vuelve la
// conexión, la app de verdad toma su lugar.
export function AppSinConexion() {
  const { respuesta, cuaderno, despachar } = useMemoria();
  const ruta = usePathname(); // la que pediste, no "/sin-conexion"
  const entrenando = ruta === "/entrenamiento" && cuaderno !== null;
  const sinRed = respuesta === "sinRed";
  const volvio = respuesta === "llego";

  useEffect(() => {
    if (!sinRed) return;
    let vigente = true;
    async function preguntar() {
      if (document.hidden || !navigator.onLine || !(await hayConexion())) return;
      const nuevo = entrenando ? await pedirCuaderno() : null;
      if (vigente) despachar({ tipo: "llego", cuaderno: nuevo });
    }
    const cada = setInterval(preguntar, CADA);
    window.addEventListener("online", preguntar);
    document.addEventListener("visibilitychange", preguntar);
    return () => {
      vigente = false;
      clearInterval(cada);
      window.removeEventListener("online", preguntar);
      document.removeEventListener("visibilitychange", preguntar);
    };
  }, [sinRed, entrenando, despachar]);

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
  return (
    <div className={estilos.marco} onClickCapture={alTocar}>
      {entrenando ? (
        <EntrenamientoAbierto />
      ) : ruta === "/" && cuaderno ? (
        <HoyEnCurso llegado={cuaderno} />
      ) : (
        !volvio && <NecesitaConexion hayCopia={cuaderno !== null} />
      )}
      {cuaderno && <Navegacion />}
    </div>
  );
}

async function hayConexion() {
  try {
    return (await fetch("/salud", { cache: "no-store", signal: AbortSignal.timeout(PRONTO) })).ok;
  } catch {
    return false;
  }
}

// Las pantallas de las que no hay copia. O ninguna, si nadie ha entrado en este navegador.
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

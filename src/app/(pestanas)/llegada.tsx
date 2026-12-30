"use client";

import {
  createContext,
  startTransition,
  use,
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { catchError, type ErrorInfo } from "next/error";
import { unstable_rethrow, useRouter } from "next/navigation";
import type { Copiada, Lectura, Lecturas, Leido } from "@/lib/copias";
import { useLector, useMemoria } from "./memoria";
import { PantallaFallo, TarjetaFallo } from "./pantalla-fallo";
import secciones from "./secciones.module.css";

const CALMA = 30_000; // lo máximo entre un intento y otro
const RECIENTE = 1_000;

type Valor = { lectura: Lectura; datos: Promise<Lecturas[Lectura]>; pedir: (desde?: number) => void };

const Contexto = createContext<Valor | null>(null);

// Las que ya se atendieron. Una pantalla se esconde y vuelve con la misma lectura: no es que llegara otra vez.
const atendidas = new WeakSet<Promise<unknown>>();

type Props<L extends Lectura> = {
  lectura: L;
  datos: Promise<Lecturas[L]>;
  necesitaPagina?: () => boolean; // si a la vista hay algo más, que solo llega con la página entera
  children?: ReactNode;
};

// Lo que una pestaña lee de la base. El servidor lo entrega como promesa: la pantalla aparece de una vez y, cuando
// responde, pasa a la memoria. Mientras la estás viendo la mantiene al día.
export function Llegada<L extends Lectura>({ lectura, datos, necesitaPagina, children }: Props<L>) {
  const { copias, cola, fallos, despachar } = useMemoria();
  const lector = useLector();
  const router = useRouter();
  const [respondio, setRespondio] = useState<Promise<unknown> | null>(null);
  const [cierre, setCierre] = useState<{ error: unknown } | null>(null);
  if (cierre) throw cierre.error; // la sesión se cerró: Next.js lo atiende y te lleva a Entrar

  useEffect(() => {
    if (atendidas.has(datos)) return;
    atendidas.add(datos);
    const pedidaEn = performance.now();
    // La promesa que entrega Next.js puede avisar en el acto. Envuelta en otra avisa después, cuando React ya terminó.
    Promise.resolve(datos).then(
      (leidos) => {
        lector.llegar({ lectura, datos: leidos } as Leido, pedidaEn);
        setRespondio(datos);
      },
      (error) => {
        try {
          unstable_rethrow(error);
        } catch {
          return setCierre({ error });
        }
        despachar({ tipo: "noLlego", lectura });
        setRespondio(datos);
      },
    );
  }, [lector, despachar, lectura, datos]);

  const pedir = useCallback((desde?: number) => {
    if (necesitaPagina?.()) router.refresh();
    else lector.actualizar(lectura, desde);
  }, [necesitaPagina, router, lector, lectura]);
  const ponerAlDia = useEffectEvent((desde?: number) => {
    if (!document.hidden) pedir(desde);
  });

  // Al volver a la app: pudo cambiar el día, o entrenaste con otro dispositivo. Lo que se pidió antes de salir no
  // sirve, porque una petición que quedó a medias puede no responder nunca. Si apenas te asomaste a otra cosa, sí.
  useEffect(() => {
    const alVolver = () => ponerAlDia(performance.now() - RECIENTE);
    document.addEventListener("visibilitychange", alVolver);
    return () => document.removeEventListener("visibilitychange", alVolver);
  }, []);

  // Cuando termina de guardarse lo que hiciste al entrenar, lo que se leyó antes ya es viejo. Hoy no lo necesita: lo
  // que haces en este navegador ya va por delante.
  const leidoEn = lectura === "hoy" ? Infinity : (copias[lectura as Copiada]?.leidoEn ?? Infinity);
  const esViejo = respondio === datos && cola.envios.length === 0 && leidoEn < cola.guardadoEn;
  useEffect(() => {
    if (esViejo) ponerAlDia();
  }, [esViejo]);

  // Si no se pudo, insiste cada vez con más calma, y de una vez cuando el teléfono dice que volvió la señal.
  const fallo = fallos[lectura];
  useEffect(() => {
    if (fallo === 0) return;
    const insistir = () => ponerAlDia();
    const espera = setTimeout(insistir, Math.min(500 * 2 ** fallo, CALMA));
    window.addEventListener("online", insistir);
    return () => {
      clearTimeout(espera);
      window.removeEventListener("online", insistir);
    };
  }, [fallo]);

  const valor = useMemo(() => ({ lectura, datos, pedir }), [lectura, datos, pedir]);
  return (
    <Contexto value={valor}>
      <SiFalla lectura={lectura}>{children}</SiFalla>
    </Contexto>
  );
}

// Si la base no responde y tampoco hay copia, no hay nada que mostrar. La lectura sigue insistiendo por detrás: en
// cuanto llega, vuelve la pantalla.
const SiFalla = catchError(function SinDatos({ lectura }: { lectura: Lectura }, { reset, retry }: ErrorInfo) {
  const { cuaderno, copias } = useMemoria();
  const hayDatos = Boolean(lectura === "hoy" ? cuaderno : copias[lectura]);
  const [habia] = useState(hayDatos); // con datos, lo que falló es otra cosa: repetirlo sola no la arregla
  useEffect(() => {
    if (hayDatos && !habia) reset();
  }, [hayDatos, habia, reset]);
  return <PantallaFallo alReintentar={() => retry()} />;
});

// Las series de un día o lo que vas a exportar solo llegan con la página. Si falla eso, lo demás de la pestaña sigue a
// la vista. Prueba otra vez cuando vuelve a llegar la página.
export const SiFallaLaSeccion = catchError(function SinSeccion(
  { esLaPantalla }: { esLaPantalla: boolean }, // en el teléfono no hay nada más a la vista
  { reset, retry }: ErrorInfo,
) {
  const datos = use(Contexto)?.datos;
  const [fallidos] = useState(datos);
  useEffect(() => {
    if (datos !== fallidos) startTransition(reset); // mientras responde, esto no se quita
  }, [datos, fallidos, reset]);
  return (
    <section className={secciones.pantalla}>
      {esLaPantalla && <h1>Algo falló</h1>}
      <TarjetaFallo que="esta parte" alReintentar={() => retry()} />
    </section>
  );
});

// La de la pestaña en la que estás. Null en la app que se abrió sin señal, que no le pregunta nada a la base.
export function useLecturaDeAqui() {
  return use(Contexto)?.lectura ?? null;
}

// Para el botón «Reintentar»
export function usePedirOtraVez() {
  const pedir = use(Contexto)?.pedir;
  return () => pedir?.(performance.now());
}

// Lo último que se sabe de una pestaña: la copia o, si todavía no hay, lo que traiga la página. Quien lo use va dentro
// de un <Suspense>, que muestra otra cosa mientras llega.
export function useCopia<L extends Copiada>(lectura: L): Lecturas[L] {
  const { copias } = useMemoria();
  const datos = useDatos<L>();
  return (copias[lectura] as Lecturas[L] | null) ?? use(datos);
}

export function useHoy(): Lecturas["hoy"] {
  const { cuaderno } = useMemoria();
  const datos = useDatos<"hoy">();
  return cuaderno ? { usuario: cuaderno.usuario, cuaderno } : use(datos);
}

// En la app que se abrió sin señal no hay <Llegada>, y tampoco hace falta: solo muestra las pantallas que tienen copia.
function useDatos<L extends Lectura>() {
  return use(Contexto)?.datos as Promise<Lecturas[L]>;
}

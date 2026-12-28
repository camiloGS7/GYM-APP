"use client";

import { Suspense, use, useRef, useState } from "react";
import { useAlSalir } from "@/componentes/al-salir";
import { Opciones } from "@/componentes/opciones";
import { aplicar, type Entrenamiento } from "@/lib/entrenamiento";
import { esFecha, type Fecha } from "@/lib/fechas";
import { conMayuscula, escribirDia } from "@/lib/formato";
import { diaDe, empacarSeries, prellenar, type FaltaLeida } from "@/lib/historial";
import { nuevoId } from "@/lib/id";
import { MensajeDeFallo, useGuardar } from "../../guardar";
import { useMemoria } from "../../memoria";
import { useParametro } from "../../parametro";
import secciones from "../../secciones.module.css";
import { Volver } from "../../volver";
import { registrarDia } from "../acciones";
import { useHistorial } from "../datos";
import { Encabezado } from "../encabezado";
import { CALENDARIO, REGISTRAR, rutaDelDia } from "../rutas";
import { CargandoSeries, Series } from "../series";

type Props = { lectura: Promise<FaltaLeida | null> };

// Un día que entrenaste y no anotaste. Llega lleno con lo de la última vez, para que solo corrijas lo distinto.
export function Registrar({ lectura }: Props) {
  const fecha = useParametro(REGISTRAR, "fecha");
  if (!esFecha(fecha)) return <NoSePuede />;
  return (
    <Suspense key={fecha} fallback={<Cargando fecha={fecha} />}>
      <Registro fecha={fecha} lectura={lectura} />
    </Suspense>
  );
}

function Cargando({ fecha }: { fecha: Fecha }) {
  const { nombre } = diaDe(useHistorial(), fecha);
  return (
    <section className={secciones.pantalla}>
      <Encabezado fecha={fecha} volver={<Volver a={rutaDelDia(fecha)}>Cancelar</Volver>}>
        {nombre}
      </Encabezado>
      <CargandoSeries />
    </section>
  );
}

function Registro({ fecha, lectura }: Props & { fecha: Fecha }) {
  const leida = use(lectura);
  const { despachar } = useMemoria();
  const { guardando, fallo, guardar } = useGuardar();

  // Al guardarlo deja de ser una falta, pero esto sigue en pantalla hasta que vuelves al día.
  const [falta, setFalta] = useState(leida);
  if (falta !== leida && !guardando) setFalta(leida);

  const [corregido, setCorregido] = useState<Entrenamiento | null>(null);
  const [diaElegido, setDiaElegido] = useState<Fecha | null>(null);
  const [estaVacio, setEstaVacio] = useState(false);
  const id = useRef<string>(null); // el mismo en cada intento: si uno sí llegó, el servidor lo reconoce
  const acabado = useRef(false);

  // Lo que corregiste sigue ahí si vuelves. Si ya guardaste o cancelaste, empieza limpia.
  useAlSalir(() => {
    if (!acabado.current) return;
    acabado.current = false;
    id.current = null;
    setCorregido(null);
    setDiaElegido(null);
    setEstaVacio(false);
  });

  if (!falta) return <NoSePuede />;
  const { plan, dias } = falta;
  const entrenamiento = corregido ?? prellenar(plan);
  const dia = diaElegido ?? dias[0];
  const conocido = plan.ejercicios.some(({ anteriores }) => anteriores.length > 0);

  function enviar() {
    const ejercicios = empacarSeries(entrenamiento);
    if (ejercicios.length === 0) return setEstaVacio(true);

    id.current ??= nuevoId();
    const nuevo = { id: id.current, fecha: dia, cubreFecha: fecha, ejercicios };
    guardar(async () => {
      const { fallo } = await registrarDia(nuevo);
      if (fallo) return { fallo, despues: () => setCorregido(null) }; // la rutina de ese día ya es otra
      acabado.current = true;
      const ruta = rutaDelDia(fecha);
      const aviso = { ruta, texto: "Entrenamiento guardado. La falta ya no cuenta." };
      return { despues: () => despachar({ tipo: "guardado", aviso }), volverA: ruta };
    });
  }

  return (
    <section className={secciones.pantalla}>
      <Encabezado
        fecha={fecha}
        volver={
          <Volver a={rutaDelDia(fecha)} alSalir={() => (acabado.current = true)}>
            Cancelar
          </Volver>
        }
      >
        {plan.nombre}
        {conocido && ". Precargado con tu vez anterior"}
      </Encabezado>
      {dias.some((otro) => otro !== fecha) && (
        <Opciones
          titulo="¿Qué día lo hiciste?"
          opciones={dias.map((valor) => ({ valor, texto: conMayuscula(escribirDia(valor)) }))}
          elegida={dia}
          alElegir={setDiaElegido}
        />
      )}
      <p className="apoyo">Toca una serie para corregirla.</p>
      <Series
        ejercicios={entrenamiento.ejercicios}
        hora="" // la pone el servidor
        alCambiar={(cambio, cerrar) => {
          setCorregido(aplicar(entrenamiento, cambio));
          setEstaVacio(false);
          cerrar();
        }}
      />
      <div className={secciones.pie}>
        {estaVacio && (
          <p role="alert" className={secciones.fallo}>
            Añade al menos una serie para guardarlo.
          </p>
        )}
        <MensajeDeFallo fallo={fallo} />
        <button type="button" className="boton pulsable" onClick={enviar} aria-disabled={guardando}>
          {guardando ? "Guardando…" : "Guardar entrenamiento"}
        </button>
      </div>
    </section>
  );
}

function NoSePuede() {
  return (
    <section className={secciones.pantalla}>
      <header>
        <Volver a={CALENDARIO}>Historial</Volver>
        <h1>Registrar entrenamiento</h1>
      </header>
      <p className="apoyo">
        Ese día no se puede registrar. Solo sirve para los que faltaste, y lo de hoy se anota entrenando.
      </p>
    </section>
  );
}

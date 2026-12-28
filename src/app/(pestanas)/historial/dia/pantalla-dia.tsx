"use client";

import { esFecha } from "@/lib/fechas";
import { diaDe, esFalta, ultimoDia, type DiaLeido } from "@/lib/historial";
import { useParametro } from "../../parametro";
import secciones from "../../secciones.module.css";
import { Volver } from "../../volver";
import { useHistorial } from "../datos";
import { Encabezado } from "../encabezado";
import { CALENDARIO, DIA, rutaDelDia } from "../rutas";
import { Falta } from "./falta";
import { Hecho } from "./hecho";

type Props = { lectura: Promise<DiaLeido | null> };

// El de la dirección. Lo que ya sabe el calendario se ve al tocarlo; las series, en cuanto llegan de la base.
// Todos los días son esta misma pantalla. Con "key", al pasar de uno a otro no hereda lo que escribías en el primero.
export function PantallaDia({ lectura }: Props) {
  const fecha = useParametro(DIA, "fecha");
  const historial = useHistorial();

  if (!esFecha(fecha)) {
    return (
      <section className={secciones.pantalla}>
        <header>
          <Volver a={CALENDARIO} soloTelefono>
            Historial
          </Volver>
          <h1>Día no encontrado</h1>
        </header>
        <p className="apoyo">Esa fecha no existe. Elige un día en el calendario.</p>
      </section>
    );
  }

  const dia = diaDe(historial, fecha);
  if (dia.hechoEl) return <Hecho key={fecha} dia={dia} lectura={lectura} ruta={rutaDelDia(fecha)} />;
  if (esFalta(dia)) return <Falta key={fecha} dia={dia} />;
  return (
    <section className={secciones.pantalla}>
      <Encabezado fecha={fecha}>{dia.nombre ?? "Sin entrenamiento"}</Encabezado>
      <p className="apoyo">Ese día no tiene un entrenamiento guardado.</p>
    </section>
  );
}

// El que acompaña al calendario en escritorio cuando no has abierto ninguno
export function UltimoDia({ lectura }: Props) {
  const historial = useHistorial();
  const fecha = ultimoDia(historial);
  if (!fecha) return null;
  return <Hecho key={fecha} dia={diaDe(historial, fecha)} lectura={lectura} ruta={CALENDARIO} Titulo="h2" />;
}

"use client";

import { useRef, useState, type ReactNode } from "react";
import { EstadoVacio } from "@/componentes/estado-vacio";
import { Grafica } from "@/componentes/grafica";
import { Icono } from "@/componentes/icono";
import type { Fecha } from "@/lib/fechas";
import {
  conMayuscula,
  escribirCambio,
  escribirCuando,
  escribirFecha,
  escribirNumero,
  escribirSerie,
} from "@/lib/formato";
import { abarcar } from "@/lib/grafica";
import {
  LISTA_MEDIDAS,
  MEDIDAS,
  resumirMedidas,
  ultimaMedida,
  vecesQueMediste,
  type Medicion,
  type Medida,
} from "@/lib/medidas";
import { puntosDe, vaEnKilos } from "@/lib/progreso";
import { useMemoria } from "../memoria";
import secciones from "../secciones.module.css";
import { HojaMedidas } from "./hoja-medidas";
import type { PropsPanel } from "./pantalla-progreso";
import estilos from "./progreso.module.css";
import { Selector } from "./selector";

const CONTORNOS = LISTA_MEDIDAS.filter((medida) => medida !== "pesoKg");
const RECIENTES = 3;

export function PanelCuerpo({ className, progreso, ...cargas }: PropsPanel) {
  const { hoy, mediciones } = progreso;
  const [abierto, setAbierto] = useState<Fecha | null>(null); // el día que estás anotando o corrigiendo
  const [aviso, setAviso] = useState(""); // solo para los lectores de pantalla: los demás ven la cifra nueva
  const boton = useRef<HTMLButtonElement>(null);
  const seAnota = useMemoria().respuesta !== "sinRed"; // en la app que se abrió sin señal solo se mira

  function abrir(fecha: Fecha) {
    setAviso("");
    setAbierto(fecha);
  }

  const registrar = seAnota && (
    <button ref={boton} type="button" className="boton secundario pulsable" onClick={() => abrir(hoy)}>
      {mediciones.at(-1)?.fecha === hoy ? "Cambiar lo de hoy" : "Registrar"}
    </button>
  );

  return (
    <div className={className}>
      {mediciones.length === 0 ? (
        <EstadoVacio icono="cuerpo" titulo="Aún no has anotado tu peso" accion={registrar}>
          Anótalo cada semana y verás cómo cambia junto a lo que levantas.
        </EstadoVacio>
      ) : (
        <>
          <Peso progreso={progreso} registrar={registrar} {...cargas} />
          <Contornos mediciones={mediciones} hoy={hoy} />
          <Registros mediciones={mediciones} hoy={hoy} alAbrir={seAnota ? abrir : undefined} />
        </>
      )}
      <p className="oculto" role="status">
        {aviso}
      </p>
      <HojaMedidas
        abierto={abierto}
        hoy={hoy}
        mediciones={mediciones}
        alternativa={boton}
        alCerrar={() => setAbierto(null)}
        alTerminar={setAviso}
      />
    </div>
  );
}

type PropsPeso = Omit<PropsPanel, "className"> & { registrar: ReactNode };

// Tu peso y, debajo, la carga de un ejercicio en los mismos días: así se ve si subes de fuerza sin subir de peso.
// Van en dos gráficas porque en una sola, con dos escalas, las líneas se cruzarían sin querer decir nada.
function Peso({ progreso, ejercicio, alElegir, mirada, alMirar, registrar }: PropsPeso) {
  const { hoy, mediciones, ejercicios } = progreso;
  const peso = ultimaMedida(mediciones, "pesoKg");
  const veces = vecesQueMediste(mediciones, "pesoKg");
  const cargas = ejercicio ? puntosDe(ejercicio) : [];
  const comparten = cargas.length > 1 ? [...veces, ...cargas] : veces;
  const tiempo = abarcar(comparten.map(({ fecha }) => fecha));

  return (
    <section className={`${estilos.tarjeta} tarjeta`}>
      <div>
        <div className={estilos.fila}>
          <div>
            <h2 className={estilos.rotulo}>Peso corporal</h2>
            {peso && (
              <p className={estilos.cifra}>
                {escribirNumero(peso.valor)} <span>kg</span>
              </p>
            )}
          </div>
          {registrar}
        </div>
        <p>{peso ? describirCambio(peso, "pesoKg", hoy) : "Aún no lo has anotado."}</p>
      </div>

      {veces.length > 1 && (
        <Grafica
          puntos={veces.map(({ fecha, valor }) => ({ fecha, valor, texto: `${escribirNumero(valor)} kg` }))}
          tiempo={tiempo}
          descripcion="Tu peso corporal cada vez que lo anotaste"
          mirada={mirada}
          alMirar={alMirar}
          baja
          sinFechas={cargas.length > 1}
        />
      )}
      {veces.length === 1 && <p className="apoyo">Cuando lo anotes otra vez verás aquí la gráfica.</p>}

      {veces.length > 1 && ejercicio && (
        <>
          <div>
            <p className={estilos.leyenda}>En ese mismo tiempo, tu mejor serie de:</p>
            <Selector ejercicios={ejercicios} elegido={ejercicio.id} alElegir={alElegir} />
          </div>
          {cargas.length > 1 ? (
            <Grafica
              puntos={cargas.map(({ fecha, valor, mejor }) => ({ fecha, valor, texto: escribirSerie(mejor) }))}
              tiempo={tiempo}
              enteros={!vaEnKilos(ejercicio)}
              descripcion={`Tu mejor serie de ${ejercicio.nombre} en ese mismo tiempo`}
              mirada={mirada}
              alMirar={alMirar}
              baja
            />
          ) : (
            <p className="apoyo">La próxima vez que lo hagas verás aquí la gráfica.</p>
          )}
        </>
      )}
    </section>
  );
}

function Contornos({ mediciones, hoy }: { mediciones: Medicion[]; hoy: Fecha }) {
  const anotados = CONTORNOS.flatMap((medida) => {
    const ultima = ultimaMedida(mediciones, medida);
    return ultima ? [{ medida, ultima }] : [];
  });
  if (anotados.length === 0) return null;
  return (
    <section className={secciones.bloque}>
      <h2>Medidas</h2>
      <ul className={secciones.lista}>
        {anotados.map(({ medida, ultima }) => (
          <li key={medida} className={secciones.fila}>
            <span className={secciones.textos}>
              {MEDIDAS[medida].nombre}
              <span className={secciones.detalle}>{describirCambio(ultima, medida, hoy)}</span>
            </span>
            <span className={estilos.valor}>{escribirNumero(ultima.valor)} cm</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

type Ultima = NonNullable<ReturnType<typeof ultimaMedida>>;

// No dice si es bueno o malo: depende de lo que busques.
function describirCambio({ fecha, cambio }: Ultima, medida: Medida, hoy: Fecha) {
  if (!cambio) return conMayuscula(escribirCuando(fecha, hoy));
  const cuando = escribirCuando(cambio.desde, hoy);
  if (cambio.valor === 0) return `Igual que ${cuando}`;
  return `${escribirCambio(cambio.valor)} ${MEDIDAS[medida].unidad} desde ${cuando}`;
}

type PropsRegistros = { mediciones: Medicion[]; hoy: Fecha; alAbrir?: (fecha: Fecha) => void };

function Registros({ mediciones, hoy, alAbrir }: PropsRegistros) {
  const [todos, setTodos] = useState(false);
  const enOrden = mediciones.toReversed();
  return (
    <section className={secciones.bloque}>
      <h2>Registros</h2>
      <ul className={secciones.lista}>
        {(todos ? enOrden : enOrden.slice(0, RECIENTES)).map((medicion) => (
          <li key={medicion.fecha}>
            <button
              type="button"
              className={`${secciones.fila} pulsable`}
              onClick={() => alAbrir?.(medicion.fecha)}
              disabled={!alAbrir}
              aria-haspopup="dialog"
            >
              <span className={secciones.textos}>
                {conMayuscula(escribirFecha(medicion.fecha, hoy))}
                <span className={secciones.detalle}>{resumirMedidas(medicion)}</span>
              </span>
              {alAbrir && <Icono nombre="lapiz" lado={20} />}
            </button>
          </li>
        ))}
      </ul>
      {!todos && enOrden.length > RECIENTES && (
        <button type="button" className="boton secundario pulsable" onClick={() => setTodos(true)}>
          Ver los {enOrden.length}
        </button>
      )}
    </section>
  );
}

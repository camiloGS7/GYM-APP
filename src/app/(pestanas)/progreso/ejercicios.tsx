import Link from "next/link";
import { EstadoVacio } from "@/componentes/estado-vacio";
import { Grafica } from "@/componentes/grafica";
import { Icono } from "@/componentes/icono";
import {
  conMayuscula,
  escribirCuando,
  escribirFecha,
  escribirNumero,
  escribirSerie,
  plural,
} from "@/lib/formato";
import { abarcar } from "@/lib/grafica";
import {
  describirAvance,
  escribirSuma,
  mejoresDe,
  puntosDe,
  subidaDe,
  vaEnKilos,
  type Punto,
} from "@/lib/progreso";
import { rutaDelDia } from "../historial/rutas";
import secciones from "../secciones.module.css";
import type { PropsPanel } from "./pantalla-progreso";
import estilos from "./progreso.module.css";
import { Selector } from "./selector";

const ULTIMAS = 4;

export function PanelEjercicios({ className, progreso, ejercicio, alElegir, mirada, alMirar }: PropsPanel) {
  if (!ejercicio) {
    return (
      <div className={className}>
        <EstadoVacio
          icono="progreso"
          titulo="Aún no hay nada que comparar"
          accion={
            <Link href="/" className="boton pulsable">
              Ver qué toca hoy
            </Link>
          }
        >
          Cuando entrenes, aquí verás cuánto peso mueves en cada ejercicio y tus récords.
        </EstadoVacio>
      </div>
    );
  }

  const { hoy, ejercicios, entrenamientos } = progreso;
  const enKilos = vaEnKilos(ejercicio);
  const puntos = puntosDe(ejercicio);
  const subida = subidaDe(ejercicio);

  return (
    <div className={className}>
      <section className={`${estilos.tarjeta} tarjeta`} aria-label={ejercicio.nombre}>
        <Selector ejercicios={ejercicios} elegido={ejercicio.id} alElegir={alElegir} />
        <Avance puntos={puntos} enKilos={enKilos} hoy={hoy} />
        {puntos.length > 1 ? (
          <div>
            <p className={estilos.leyenda}>Tu {enKilos ? "serie más pesada" : "mejor serie"} de cada día</p>
            <Grafica
              puntos={puntos.map(({ fecha, valor, mejor }) => ({ fecha, valor, texto: escribirSerie(mejor) }))}
              tiempo={abarcar(puntos.map(({ fecha }) => fecha))}
              enteros={!enKilos}
              descripcion={`Tu mejor serie de ${ejercicio.nombre} de cada día`}
              mirada={mirada}
              alMirar={alMirar}
            />
          </div>
        ) : (
          <p className="apoyo">La próxima vez que lo hagas verás aquí la gráfica.</p>
        )}
      </section>

      {subida && (
        <section
          className={`${estilos.subida} tarjeta`}
          data-listo={subida.listo || undefined}
          aria-label="Qué peso usar"
        >
          <Icono nombre={subida.listo ? "arriba" : "pesa"} />
          <div>
            <p className={estilos.fuerte}>{subida.titulo}</p>
            <p className="apoyo">{subida.detalle}</p>
          </div>
        </section>
      )}

      <Records ejercicio={ejercicio.nombre} puntos={puntos} enKilos={enKilos} hoy={hoy} />

      <section className={secciones.bloque}>
        <h2>Últimas sesiones</h2>
        <ul className={secciones.lista}>
          {puntos.slice(-ULTIMAS).reverse().map(({ fecha, mejor, total }) => (
            <li key={fecha}>
              <Link
                href={rutaDelDia(entrenamientos.find((dia) => dia.fecha === fecha)?.cubreFecha ?? fecha)}
                className={`${secciones.fila} pulsable`}
              >
                <span className={secciones.textos}>
                  {conMayuscula(escribirFecha(fecha, hoy))}
                  <span className={secciones.detalle}>{escribirTotal(total, enKilos)}</span>
                </span>
                <span className={estilos.valor}>{escribirSerie(mejor)}</span>
                <Icono nombre="derecha" lado={20} />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

type PropsPuntos = { puntos: Punto[]; enKilos: boolean; hoy: string };

function Avance({ puntos, enKilos, hoy }: PropsPuntos) {
  const { fecha, valor, mejor } = puntos.at(-1)!;
  const deReps = valor === 1 ? "repetición" : "repeticiones";
  return (
    <div>
      <p className="apoyo">Última vez, {escribirCuando(fecha, hoy)}</p>
      <p className={estilos.cifra}>
        {escribirNumero(valor)} <span>{enKilos ? `kg × ${mejor.repeticiones}` : deReps}</span>
      </p>
      {puntos.length > 1 && <p>{describirAvance(puntos, enKilos, hoy)}</p>}
    </div>
  );
}

function Records({ ejercicio, puntos, enKilos, hoy }: PropsPuntos & { ejercicio: string }) {
  const { serie, dia } = mejoresDe(puntos);
  const filas = [
    {
      nombre: enKilos ? "Más peso" : "Más repeticiones seguidas",
      suma: null,
      punto: serie!,
      valor: escribirSerie(serie!.mejor),
    },
    {
      nombre: enKilos ? "Más kg levantados en un día" : "Más repeticiones en un día",
      suma: escribirSuma(dia!, enKilos),
      punto: dia!,
      valor: enKilos ? `${escribirNumero(dia!.total)} kg` : plural(dia!.total, "rep"),
    },
  ];
  return (
    <section className={secciones.bloque}>
      <h2>Récords de {ejercicio}</h2>
      <ul className={secciones.lista}>
        {filas.map(({ nombre, suma, punto, valor }) => (
          <li key={nombre} className={`${secciones.fila} ${estilos.record}`}>
            <Icono nombre="trofeo" />
            <span className={secciones.textos}>
              {nombre}
              {suma && <span className={secciones.detalle}>{suma}</span>}
              <span className={secciones.detalle}>{conMayuscula(escribirCuando(punto.fecha, hoy))}</span>
            </span>
            <span className={estilos.valor}>{valor}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function escribirTotal(total: number, enKilos: boolean) {
  return enKilos ? `${escribirNumero(total)} kg levantados` : plural(total, "repetición", "repeticiones");
}

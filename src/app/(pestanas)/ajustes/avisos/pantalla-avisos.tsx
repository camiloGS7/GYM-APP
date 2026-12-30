"use client";

import { useId, useState } from "react";
import { Contador } from "@/componentes/contador";
import { Icono } from "@/componentes/icono";
import { Interruptor } from "@/componentes/interruptor";
import {
  avisoDeAgua,
  avisoDeEntreno,
  horasDeAgua,
  LIMITES_CADA,
  mismosAvisos,
  type AjustesAvisos,
  type Aviso,
} from "@/lib/avisos";
import type { Ajustes } from "@/lib/copias";
import type { Hora } from "@/lib/fechas";
import { conMayuscula, escribirHora, nombreDelDia, unirConY } from "@/lib/formato";
import { AvisoGuardado } from "../../aviso-guardado";
import { MensajeDeFallo, useGuardar } from "../../guardar";
import { useMemoria } from "../../memoria";
import secciones from "../../secciones.module.css";
import { Volver } from "../../volver";
import { guardarAvisos } from "../acciones";
import { useAjustes } from "../datos";
import estilos from "./avisos.module.css";
import { Dispositivo } from "./dispositivo";

const [MINIMO, MAXIMO] = LIMITES_CADA;
const CADA = Array.from({ length: MAXIMO - MINIMO + 1 }, (_, i) => MINIMO + i);

// Las horas que cambias aquí solo llegan a la base con "Guardar cambios".
export function PantallaAvisos() {
  const datos = useAjustes();
  const { ajustes, activo, clave } = datos.avisos;
  const { despachar } = useMemoria();
  const { guardando, fallo, guardar } = useGuardar();
  const [borrador, setBorrador] = useState<Partial<AjustesAvisos>>({}); // vacío: como está guardado
  const idError = useId();

  const ahora = { ...ajustes, ...borrador };
  const { entreno, entrenoHora, agua, aguaDesde, aguaHasta, aguaCada } = ahora;
  const hayCambios = !mismosAvisos(ajustes, ahora);
  const alReves = aguaHasta < aguaDesde;
  const muestra = muestraDe(datos, ahora);

  function cambiar(parte: Partial<AjustesAvisos>) {
    setBorrador({ ...borrador, ...parte });
    despachar({ tipo: "visto" }); // lo que guardaste antes ya no es lo que ves
  }

  function alternarAgua(encendida: boolean) {
    // Apagada no se ven sus horas. Si quedaron al revés, vuelven las que había.
    const horas = alReves ? { aguaDesde: ajustes.aguaDesde, aguaHasta: ajustes.aguaHasta } : {};
    cambiar({ agua: encendida, ...horas });
  }

  function alGuardar() {
    if (alReves) return;
    guardar(async () => {
      await guardarAvisos(ahora);
      return {
        despues() {
          // Si alcanzaste a cambiarle algo más, eso todavía no está guardado.
          setBorrador((actual) => (actual === borrador ? {} : actual));
          despachar({ tipo: "guardado", aviso: { ruta: "/ajustes/avisos", texto: "Cambios guardados." } });
        },
      };
    });
  }

  return (
    <section className={secciones.pantalla}>
      <header>
        <Volver a="/ajustes" soloTelefono>
          Ajustes
        </Volver>
        <h1>Avisos</h1>
      </header>
      <AvisoGuardado />

      {muestra && (
        <figure className={secciones.bloque}>
          <div className={estilos.muestra}>
            <span className={estilos.icono}>
              <Icono nombre="pesa" lado={28} grosor={2.5} />
            </span>
            <div>
              <p>{muestra.aviso.titulo}</p>
              <p>{muestra.aviso.texto}</p>
            </div>
          </div>
          <figcaption className={secciones.nota}>Así te llegará {muestra.cuando}.</figcaption>
        </figure>
      )}

      <Dispositivo activo={activo} clave={clave} />

      <div className={`${secciones.bloque} ${estilos.tipo}`}>
        <h2>
          <Interruptor activo={entreno} alCambiar={(encendido) => cambiar({ entreno: encendido })}>
            Entrenamiento
          </Interruptor>
        </h2>
        {entreno && (
          <div className={secciones.lista}>
            <CampoHora nombre="Hora" valor={entrenoHora} alCambiar={(hora) => cambiar({ entrenoHora: hora })} />
          </div>
        )}
        {entreno && <p className={secciones.nota}>{cuandoEntrenas(datos)}</p>}
      </div>

      <div className={`${secciones.bloque} ${estilos.tipo}`}>
        <h2>
          <Interruptor activo={agua} alCambiar={alternarAgua}>
            Agua
          </Interruptor>
        </h2>
        {agua && (
          <div className={secciones.lista}>
            <CampoHora nombre="Desde" valor={aguaDesde} alCambiar={(hora) => cambiar({ aguaDesde: hora })} />
            <CampoHora
              nombre="Hasta"
              valor={aguaHasta}
              alCambiar={(hora) => cambiar({ aguaHasta: hora })}
              idError={alReves ? idError : undefined}
            />
            <Contador
              nombre="Horas entre avisos"
              valor={aguaCada}
              valores={CADA}
              unidad={aguaCada === 1 ? "hora" : "horas"}
              alCambiar={(horas) => cambiar({ aguaCada: horas })}
            >
              <span className={estilos.cada}>Cada</span>
            </Contador>
          </div>
        )}
        {agua && alReves && (
          <p id={idError} role="alert" className={secciones.error}>
            «Hasta» tiene que ser después de «Desde».
          </p>
        )}
        {agua && !alReves && <p className={secciones.nota}>{cuantosDeAgua(ahora)}</p>}
      </div>

      {(hayCambios || fallo) && (
        <div className={secciones.pie}>
          <MensajeDeFallo fallo={fallo} />
          {hayCambios && (
            <div className={secciones.botones}>
              <button
                type="button"
                className="boton secundario pulsable"
                onClick={() => !guardando && setBorrador({})}
                aria-disabled={guardando}
              >
                Descartar
              </button>
              <button
                type="button"
                className="boton pulsable"
                onClick={alGuardar}
                aria-disabled={guardando || (agua && alReves)}
              >
                {guardando ? "Guardando…" : "Guardar cambios"}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

type PropsHora = { nombre: string; valor: Hora; alCambiar: (hora: Hora) => void; idError?: string };

// La rueda de horas del teléfono. Tiene un botón para dejarla vacía, y sin hora no hay aviso: se queda la que estaba.
function CampoHora({ nombre, valor, alCambiar, idError }: PropsHora) {
  return (
    <label className={estilos.hora}>
      {nombre}
      <input
        type="time"
        value={valor}
        onChange={({ target }) => target.value && alCambiar(target.value)}
        aria-invalid={idError !== undefined}
        aria-describedby={idError}
      />
    </label>
  );
}

const diasQueEntrenas = ({ semana }: Ajustes) => {
  return semana.filter(({ esDescanso, ejercicios }) => !esDescanso && ejercicios.length > 0);
};

// Con tu rutina de verdad: el del primer día de la semana que entrenas.
function muestraDe(datos: Ajustes, { entreno, agua }: AjustesAvisos): { aviso: Aviso; cuando: string } | null {
  const dia = diasQueEntrenas(datos).at(0);
  if (entreno && dia) {
    const nombreDe = (ejercicio: string) => datos.catalogo.find(({ id }) => id === ejercicio)!.nombre;
    const nombres = dia.ejercicios.map(({ ejercicioId }) => nombreDe(ejercicioId));
    return { aviso: avisoDeEntreno(dia.diaSemana, dia.nombre, nombres), cuando: `el ${nombreDelDia(dia.diaSemana)}` };
  }
  const { metaEntreno } = datos.agua;
  return agua ? { aviso: avisoDeAgua(metaEntreno / 2, metaEntreno), cuando: "si vas por la mitad de tu meta" } : null;
}

function cuandoEntrenas(datos: Ajustes) {
  const dias = diasQueEntrenas(datos).map(({ diaSemana }) => nombreDelDia(diaSemana));
  if (dias.length === 0) return "Llegará los días que entrenas, cuando crees tu rutina.";
  return `${conMayuscula(unirConY(dias))}, según tu rutina. Si ya empezaste a entrenar, no llega.`;
}

function cuantosDeAgua(ajustes: AjustesAvisos) {
  const horas = horasDeAgua(ajustes);
  const [primera, ultima] = [horas[0], horas.at(-1)!].map(escribirHora); // terminan en punto: "7:00 p. m."
  const cuantos = horas.length === 1 ? "Uno al día." : `Hasta ${horas.length} al día, de ${primera} a ${ultima}`;
  return `${cuantos} Solo si vas por debajo de tu meta.`;
}

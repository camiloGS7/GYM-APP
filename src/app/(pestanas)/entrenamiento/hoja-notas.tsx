import { useId, useState, type SubmitEvent } from "react";
import campos from "@/componentes/campos.module.css";
import { Hoja, type PropsHoja } from "@/componentes/hoja";
import { LARGO_NOTA } from "@/lib/ejercicios";
import type { Accion, EjercicioEnCurso } from "@/lib/entrenamiento";
import estilos from "./hojas.module.css";

type Props = Pick<PropsHoja, "abierta" | "alCerrar"> & {
  ejercicio: EjercicioEnCurso;
  despachar: (accion: Accion) => void;
};

export function HojaNotas({ ejercicio, despachar, ...hoja }: Props) {
  const { id, nombre, nota, notaDeHoy } = ejercicio;
  const ids = useId();
  // Si cierras la hoja sin guardar, al abrirla otra vez sigue lo que escribiste.
  const [borrador, setBorrador] = useState<{ id: string; siempre: string; hoy: string } | null>(null);
  const escrito = borrador?.id === id ? borrador : { id, siempre: nota ?? "", hoy: notaDeHoy ?? "" };

  function guardar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    const siempre = escrito.siempre.trim() || null;
    const hoy = escrito.hoy.trim() || null;
    despachar({
      tipo: "anotar",
      siempre: siempre === nota ? undefined : siempre,
      hoy: hoy === notaDeHoy ? undefined : hoy,
    });
    setBorrador(null);
    hoja.alCerrar();
  }

  return (
    <Hoja {...hoja} titulo={`Notas de ${nombre}`}>
      <form className={estilos.notas} onSubmit={guardar}>
        <div className={campos.texto}>
          <label htmlFor={`${ids}-siempre`}>
            Siempre
            <span>Asiento, agarre o ajuste de la máquina</span>
          </label>
          <textarea
            id={`${ids}-siempre`}
            rows={2}
            maxLength={LARGO_NOTA}
            value={escrito.siempre}
            onChange={(evento) => setBorrador({ ...escrito, siempre: evento.target.value })}
          />
        </div>
        <div className={campos.texto}>
          <label htmlFor={`${ids}-hoy`}>
            Solo hoy
            <span>Molestias o algo que quieras recordar</span>
          </label>
          <textarea
            id={`${ids}-hoy`}
            rows={2}
            maxLength={LARGO_NOTA}
            value={escrito.hoy}
            onChange={(evento) => setBorrador({ ...escrito, hoy: evento.target.value })}
          />
        </div>
        <button type="submit" className="boton pulsable">
          Guardar notas
        </button>
      </form>
    </Hoja>
  );
}

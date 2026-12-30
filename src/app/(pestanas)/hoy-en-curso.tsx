"use client";

import Link from "next/link";
import { EstadoVacio } from "@/componentes/estado-vacio";
import { armarHoy, recibir, type Cuaderno } from "@/lib/cuaderno";
import { conEntrenamiento, esElMismoDia } from "@/lib/hoy";
import { Agua } from "./agua";
import { AvisoDelDia } from "./aviso-cola";
import { useHoy } from "./llegada";
import { Saludo } from "./marco-dia";
import { useMemoria } from "./memoria";
import { PantallaHoy } from "./pantalla-hoy";

export function Dia() {
  const { usuario, cuaderno } = useHoy();
  return cuaderno ? <HoyEnCurso llegado={cuaderno} /> : <SinRutina nombre={usuario.nombre} />;
}

// Lo que hiciste en este navegador va por delante de lo que llegó de la base.
export function HoyEnCurso({ llegado }: { llegado: Cuaderno }) {
  const { cuaderno: recordado, enCurso, cola, despachar } = useMemoria();
  const cuaderno = recibir(recordado ?? null, llegado, cola);
  const planeado = armarHoy(cuaderno);
  const abierto = enCurso && esElMismoDia(enCurso.hoy, planeado) ? enCurso.entrenamiento : planeado.entrenamiento;
  const hoy = conEntrenamiento(planeado, abierto);

  return (
    <PantallaHoy
      hoy={hoy}
      aviso={<AvisoDelDia />}
      agua={<Agua {...cuaderno.agua} hoy={hoy} />}
      alEmpezar={() => despachar({ tipo: "empezar", hoy: planeado, ahora: new Date().toISOString() })}
    />
  );
}

function SinRutina({ nombre }: { nombre: string }) {
  return (
    <main className="pantalla">
      <header>
        <Saludo nombre={nombre} />
        <h1>Hoy</h1>
      </header>
      <EstadoVacio
        icono="calendario"
        titulo="Aún no tienes rutina"
        accion={
          <Link href="/ajustes/rutina" className="boton pulsable">
            Crear mi rutina
          </Link>
        }
      >
        Elige qué días entrenas y con qué ejercicios. Aquí verás qué toca cada día.
      </EstadoVacio>
    </main>
  );
}

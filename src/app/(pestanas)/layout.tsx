import { Suspense } from "react";
import { Navegacion } from "@/componentes/navegacion";
import { quienVisita } from "@/servidor/sesion";
import { InstalarSinConexion } from "../sin-conexion/instalar";
import { OlvidarAviso } from "./aviso-guardado";
import { Cuenta, Pantallas } from "./cuenta";
import estilos from "./layout.module.css";
import { ProveedorMemoria } from "./memoria";
import { RenovarAvisos } from "./renovar-avisos";

// Marco de las pantallas con pestañas. Al cambiar de una a otra solo se reemplaza "children":
// la barra sigue montada y por eso su indicador puede deslizarse.
export default function LayoutPestanas({ children }: LayoutProps<"/">) {
  return (
    <ProveedorMemoria>
      <Suspense fallback={null}>
        <DeQuien />
        <OlvidarAviso />
      </Suspense>
      <div className={estilos.marco}>
        <Pantallas>{children}</Pantallas>
        <Navegacion />
      </div>
      <InstalarSinConexion />
      <RenovarAvisos />
    </ProveedorMemoria>
  );
}

// No exige la sesión: de eso se encarga cada pantalla. Un error aquí se llevaría también las pestañas.
async function DeQuien() {
  const usuario = await quienVisita().catch(() => null);
  return usuario && <Cuenta id={usuario.id} />;
}

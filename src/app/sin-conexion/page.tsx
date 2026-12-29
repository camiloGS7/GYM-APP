import type { Metadata } from "next";
import { ProveedorMemoria } from "../(pestanas)/memoria";
import { AppSinConexion } from "./app-sin-conexion";

export const metadata: Metadata = { title: "Sin conexión" };

// La que abre el service worker cuando el servidor no responde, en la dirección que hayas pedido. Es igual para todos
// y no lleva datos: lo tuyo lo lee de este navegador.
export default function PaginaSinConexion() {
  return (
    <ProveedorMemoria sinRed>
      <AppSinConexion />
    </ProveedorMemoria>
  );
}

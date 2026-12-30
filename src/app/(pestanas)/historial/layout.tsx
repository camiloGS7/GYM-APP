import { leerHistorial } from "@/servidor/historial";
import { exigirSesion } from "@/servidor/sesion";
import { ProveedorHistorial } from "./datos";
import { Marco } from "./marco";

// Igual que en Ajustes, entrega la lectura como promesa: el título aparece de una vez y el calendario, cuando
// responde la base.
export default function LayoutHistorial({ children }: LayoutProps<"/historial">) {
  return (
    <ProveedorHistorial datos={exigirSesion().then(leerHistorial)}>
      <Marco>{children}</Marco>
    </ProveedorHistorial>
  );
}

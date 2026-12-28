import { leerHistorial } from "@/servidor/historial";
import { ProveedorHistorial } from "./datos";
import { Marco } from "./marco";

// Igual que en Ajustes, entrega la lectura como promesa: el título aparece de una vez y el calendario, cuando
// responde la base.
export default function LayoutHistorial({ children }: LayoutProps<"/historial">) {
  return (
    <ProveedorHistorial datos={leerHistorial()}>
      <Marco>{children}</Marco>
    </ProveedorHistorial>
  );
}

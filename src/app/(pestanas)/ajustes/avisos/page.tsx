import type { Metadata } from "next";
import { PantallaAvisos } from "./pantalla-avisos";

export const metadata: Metadata = { title: "Avisos" };

export default function PaginaAvisos() {
  return <PantallaAvisos />;
}

import type { Metadata } from "next";
import { PantallaAgua } from "./pantalla-agua";

export const metadata: Metadata = { title: "Agua" };

export default function PaginaAgua() {
  return <PantallaAgua />;
}

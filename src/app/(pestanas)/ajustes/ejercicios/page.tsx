import type { Metadata } from "next";
import { Catalogo } from "./catalogo";

export const metadata: Metadata = { title: "Ejercicios" };

export default function PaginaEjercicios() {
  return <Catalogo />;
}

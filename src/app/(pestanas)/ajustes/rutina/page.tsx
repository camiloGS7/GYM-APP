import type { Metadata } from "next";
import { Semana } from "./semana";

export const metadata: Metadata = { title: "Rutina semanal" };

export default function PaginaRutina() {
  return <Semana />;
}

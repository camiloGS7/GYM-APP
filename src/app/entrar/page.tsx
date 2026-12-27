import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Icono } from "@/componentes/icono";
import { quienVisita } from "@/servidor/sesion";
import estilos from "./entrar.module.css";
import { Formulario } from "./formulario";

export const metadata: Metadata = { title: "Entrar" };

export default function PaginaEntrar() {
  return (
    <main className={estilos.entrar}>
      <Suspense fallback={null}>
        <PasarSiYaEntraste />
      </Suspense>
      <span className={estilos.logo}>
        <Icono nombre="pesa" lado={44} grosor={2.5} />
      </span>
      <h1>Inicia sesión</h1>
      <p className="apoyo">App privada: solo entra quien ya tiene cuenta.</p>
      <Formulario />
    </main>
  );
}

// Si la base no responde, deja la pantalla como está: el error saldrá al intentar entrar.
async function PasarSiYaEntraste() {
  if (await quienVisita().catch(() => null)) redirect("/");
  return null;
}

"use server";

import { headers } from "next/headers";
import { redirect, RedirectType } from "next/navigation";
import { z } from "zod";
import { auth } from "@/servidor/auth";
import { copiarCookies } from "@/servidor/sesion";
import { variablesPorPoner } from "@/servidor/variables";

const Datos = z.object({ correo: z.email().max(254), contrasena: z.string().min(1).max(128) });

// Devuelve el mensaje de error, o te lleva a Hoy. El mensaje no dice cuál de los dos datos falló:
// así nadie averigua qué correo tiene la cuenta.
export async function entrar(_anterior: string | null, formulario: FormData): Promise<string> {
  const datos = Datos.safeParse(Object.fromEntries(formulario));
  if (!datos.success) return "Escribe tu correo completo y tu contraseña.";

  const respuesta = await pedirSesion(datos.data);
  if (respuesta?.status === 401) return "El correo y la contraseña no coinciden. Revísalos e inténtalo otra vez.";
  if (respuesta?.status === 429) return "Demasiados intentos seguidos. Espera un minuto e inténtalo otra vez.";
  if (!respuesta?.ok) {
    return variablesPorPoner().length > 0
      ? "Falta una variable en el servidor o está mal escrita. Abre /salud para ver cuál."
      : "No se pudo comprobar tu cuenta. Espera un momento e inténtalo otra vez.";
  }

  await copiarCookies(respuesta);
  redirect("/", RedirectType.replace); // sin dejar esta pantalla en el historial
}

// Se le entrega a Better Auth como una visita y no como una función, porque solo a las visitas les
// cuenta los intentos.
async function pedirSesion({ correo, contrasena }: z.infer<typeof Datos>) {
  try {
    return await auth().handler(
      new Request("http://localhost/api/auth/sign-in/email", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-real-ip": (await headers()).get("x-real-ip") ?? "127.0.0.1", // en tu computador no llega
        },
        body: JSON.stringify({ email: correo, password: contrasena }),
      }),
    );
  } catch (error) {
    console.error(error);
    return null;
  }
}

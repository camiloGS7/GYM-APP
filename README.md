# App de gym

App personal para registrar entrenamientos. Se instala en el iPhone y también funciona en el computador.

Todavía no tiene inicio de sesión ni guarda lo que confirmas: muestra datos de ejemplo.

## Empezar

Hace falta Node 24, pnpm (`npm install -g pnpm@latest`) y una base de datos PostgreSQL 18. Esta app usa Neon.

1. `pnpm install` instala las dependencias.
2. `npm install -g neon@latest` y luego `neon link`. Pregunta el proyecto y la rama, y escribe las direcciones de la base en `.env.local`. Sin Neon, copia `.env.example` con ese nombre y complétalo.
3. Si la base está vacía, `pnpm db:migrar` crea las tablas y `pnpm ejemplos` les pone datos de ejemplo.
4. `pnpm dev` abre la app en http://localhost:3000.

## Comandos

| Comando | Para qué |
| --- | --- |
| `pnpm dev` | Trabajar: la página se actualiza al guardar |
| `pnpm test` | Correr las pruebas |
| `pnpm lint` | Buscar errores en el código |
| `pnpm build` | Construir la versión de producción; también revisa los tipos |
| `pnpm start` | Abrir la versión construida |
| `pnpm ejemplos` | Crear los datos de ejemplo, o rehacerlos con las fechas de hoy |
| `pnpm ejemplos:borrar` | Borrar los ejemplos sin tocar lo tuyo |
| `pnpm db:generar`, `db:planear` y `db:migrar` | Cambiar el modelo de datos, como se explica abajo |

## Dónde está cada cosa

- `src/app`: las páginas. Cada carpeta es una dirección; las que llevan paréntesis solo agrupan.
- `src/app/globals.css`: colores, letra y medidas.
- `src/app/icon.svg`: el icono. De él salen los PNG de `public` y `src/app/apple-icon.png`.
- `src/componentes`: piezas que comparten varias páginas.
- `src/lib`: las reglas, sin interfaz ni base de datos. Cada archivo `.test.ts` prueba al que tiene al lado.
- `src/servidor`: lo que consulta la base. Nunca llega al navegador.
- `src/prisma`: el modelo de datos (`contract.prisma`), los tipos que salen de él y la conexión.
- `migrations`: los cambios que ha tenido la base, en orden.
- `scripts/ejemplos.ts`: crea y borra los datos de ejemplo.
- `docs/modelo-de-datos.md`: por qué el modelo es así.

## La base de datos

`.env.local` tiene dos direcciones de la misma base. Llevan la contraseña, así que ese archivo nunca se sube:

- `DATABASE_URL` es la de la app. Pasa por un intermediario que reparte las conexiones.
- `DATABASE_URL_UNPOOLED` es la directa, para las migraciones.

### Cambiar el modelo

1. Edita `src/prisma/contract.prisma` y corre `pnpm db:generar`, que actualiza los tipos.
2. `pnpm db:planear --name agregar-agua` escribe la migración en `migrations`. Al final muestra el SQL: léelo.
3. `neon checkout ensayo --create` crea una copia de la base y apunta `.env.local` a ella. Corre ahí `pnpm db:migrar` y prueba la app. La copia se borra sola a los 7 días.
4. `neon checkout production` vuelve a la base real. Corre otra vez `pnpm db:migrar`.

Una migración que ya se aplicó no se edita ni se borra. Para corregirla se crea otra.

## Verla en el iPhone sin publicarla

1. En el computador: `pnpm build` y después `pnpm start --port 3001`.
2. Con el iPhone en la misma red, abre en Safari `http://IP:3001`. La IP del computador es la «Dirección IPv4» que muestra `ipconfig`.

## Publicar en Railway

Hasta que exista el inicio de sesión, cualquiera con la dirección podría ver la app.

1. En https://railway.com/new elige **Deploy from GitHub repo** y este repositorio.
2. Abre el servicio y, en **Variables**, añade `DATABASE_URL` con el valor de `.env.local`.
3. En **Settings**:
   - Elige la región US East (Virginia), la más cercana a Bogotá y a la base.
   - Añade un healthcheck de tipo HTTP con la ruta `/salud`.
   - En **Networking**, pulsa **Generate Domain** para crear la dirección pública.

Después, cada `git push` a `main` publica la versión nueva. Railway mantiene la anterior hasta que `/salud` responde en la nueva. Las migraciones no van incluidas: se aplican antes, con `pnpm db:migrar`.

## Instalar en el iPhone

1. Abre la dirección pública en Safari.
2. Toca Compartir y luego Agregar a Inicio.
3. Deja activado «Abrir como app web» y toca Agregar.

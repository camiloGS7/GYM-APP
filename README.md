# App de gym

App personal para registrar entrenamientos. Se instala en el iPhone y también funciona en el computador.

Cada cuenta ve solo sus datos. En Ajustes creas tus ejercicios y armas tu rutina. Lo que confirmas al entrenar todavía no se guarda.

## Empezar

Hace falta Node 24, pnpm (`npm install -g pnpm@latest`) y una base de datos PostgreSQL 18. Esta app usa Neon.

1. `pnpm install` instala las dependencias.
2. `npm install -g neon@latest` y luego `neon link`. Pregunta el proyecto y la rama, y escribe las direcciones de la base en `.env.local`. Sin Neon, copia `.env.example` con ese nombre y complétalo.
3. En `.env.local` añade `BETTER_AUTH_SECRET`. `.env.example` dice cómo crear el valor.
4. Si la base está vacía, `pnpm db:migrar` crea las tablas, `pnpm usuario` crea tu cuenta y `pnpm ejemplos` le pone datos de ejemplo.
5. `pnpm dev` abre la app en http://localhost:3000.

## Comandos

| Comando | Para qué |
| --- | --- |
| `pnpm dev` | Trabajar: la página se actualiza al guardar |
| `pnpm test` | Correr las pruebas |
| `pnpm lint` | Buscar errores en el código |
| `pnpm build` | Construir la versión de producción; también revisa los tipos |
| `pnpm start` | Abrir la versión construida |
| `pnpm usuario` | Crear una cuenta, o cambiar el nombre, el correo o la contraseña de una |
| `pnpm ejemplos` | Crear los datos de ejemplo, o rehacerlos con las fechas de hoy |
| `pnpm ejemplos:borrar` | Borrar los ejemplos sin tocar lo tuyo |
| `pnpm db:generar`, `db:planear` y `db:migrar` | Cambiar el modelo de datos, como se explica abajo |

## Dónde está cada cosa

- `src/app`: las páginas. Cada carpeta es una dirección; las que llevan paréntesis solo agrupan.
- `src/proxy.ts`: el portero. Decide qué se puede abrir sin sesión.
- `src/app/globals.css`: colores, letra y medidas.
- `src/app/icon.svg`: el icono. De él salen los PNG de `public` y `src/app/apple-icon.png`.
- `src/componentes`: piezas que comparten varias páginas.
- `src/lib`: las reglas, sin interfaz ni base de datos. Cada archivo `.test.ts` prueba al que tiene al lado.
- `src/servidor`: lo que lee y guarda en la base, valida los datos y comprueba la sesión. Nunca llega al navegador.
- `src/prisma`: el modelo de datos (`contract.prisma`), los tipos que salen de él y la conexión.
- `migrations`: los cambios que ha tenido la base, en orden.
- `scripts`: lo que hacen `pnpm usuario`, `pnpm ejemplos` y la primera parte de `pnpm db:migrar`.
- `docs/modelo-de-datos.md`: por qué el modelo es así.

## Las cuentas

La app no tiene registro. Las cuentas se crean con `pnpm usuario`, en la terminal. El mismo comando cambia el nombre, el correo o una contraseña olvidada, sin tocar los datos.

Cada cuenta ve solo lo suyo. `exigirSesion()` devuelve quién eres, y con ese `id` se filtra cada consulta. La base no filtra sola: una consulta sin él mostraría los datos de todas las cuentas.

## La sesión

Al entrar, la base guarda una sesión y tu navegador recibe una cookie firmada. Desde ahí hay dos controles:

1. `src/proxy.ts` revisa la firma de la cookie en cada visita, sin ir a la base. Sin ella, te lleva a la pantalla para entrar. Una página nueva queda protegida sin hacer nada.
2. `exigirSesion()` pregunta a la base si la sesión sigue abierta y de quién es. **Toda función que lea o cambie datos empieza por ahí**, porque el portero no ve si una sesión se cerró, y una acción se puede llamar también desde una página abierta.

La sesión vence a los 90 días sin usar la app. «Cerrar sesión», en Ajustes, solo cierra la de ese dispositivo. Cambiar la contraseña con `pnpm usuario` cierra todas las de esa cuenta, y cambiar `BETTER_AUTH_SECRET`, las de todas.

## Cómo se guarda un cambio

Un botón de Guardar llama a una acción del servidor, en `src/app/(pestanas)/ajustes/acciones.ts`. Cualquiera puede llamarla con datos inventados, sin pasar por la pantalla, así que todas siguen el mismo orden:

1. `exigirSesion()` dice de quién es la sesión.
2. `src/servidor/validar.ts` comprueba la forma de los datos: que haya de 1 a 20 series, que no sobre ni falte ningún campo.
3. Una función de `src/servidor` comprueba que lo que se va a cambiar sea de esa cuenta y lo guarda.
4. `refresh()` manda en la misma respuesta la pantalla con los datos nuevos.

`pnpm test` falla si a una acción nueva se le olvida el primer paso.

## La base de datos

`.env.local` tiene dos direcciones de la misma base. Llevan la contraseña, así que ese archivo nunca se sube:

- `DATABASE_URL` es la de la app. Pasa por un intermediario que reparte las conexiones.
- `DATABASE_URL_UNPOOLED` es la directa, para las migraciones.

Ahí viven dos grupos de tablas. Las de los entrenamientos las maneja Prisma. Las de las cuentas y las sesiones, en el esquema `auth`, las maneja Better Auth. `pnpm db:migrar` pone al día las dos.

### Cambiar el modelo

1. Edita `src/prisma/contract.prisma` y corre `pnpm db:generar`, que actualiza los tipos.
2. `pnpm db:planear --name agregar-agua` escribe la migración en `migrations`. Al final muestra el SQL: léelo.
3. `neon checkout ensayo --create` crea una copia de la base y apunta `.env.local` a ella. Corre ahí `pnpm db:migrar` y prueba la app. La copia se borra sola a los 7 días.
4. `neon checkout production` vuelve a la base real. Corre otra vez `pnpm db:migrar`, cuando nadie esté usando la app: durante unos segundos puede tardar o mostrar un error.

Una migración que ya se aplicó no se edita ni se borra. Para corregirla se crea otra.

## Verla en el iPhone sin publicarla

1. En el computador: `pnpm build` y después `pnpm start --port 3001`.
2. Con el iPhone en la misma red, abre en Safari `http://IP:3001`. La IP del computador es la «Dirección IPv4» de tu Wi-Fi o de tu Ethernet en `ipconfig`. Las de una VPN o de adaptadores virtuales no sirven.

Así la contraseña viaja sin cifrar por esa red, porque la dirección es `http`. Hazlo solo en la de tu casa.

## Publicar en Railway

1. En https://railway.com/new elige **Deploy from GitHub repo** y este repositorio.
2. Abre el servicio y, en **Variables**, añade estas dos y pulsa **Deploy**:
   - `DATABASE_URL`, con el valor de `.env.local`, sin las comillas.
   - `BETTER_AUTH_SECRET`, con uno nuevo, creado como dice `.env.example`. Tu cuenta es la misma, porque está en la base.
3. En **Settings**:
   - Elige la región US East (Virginia), la más cercana a Bogotá y a la base.
   - Añade un healthcheck de tipo HTTP con la ruta `/salud`.
   - En **Networking**, pulsa **Generate Domain** para crear la dirección pública.

Si falta una variable o está mal escrita, `/salud` responde con un error que dice cuál. Con el healthcheck, esa versión no se publica y el motivo queda en sus **Deploy Logs**.

Después, cada `git push` a `main` publica la versión nueva. Railway mantiene la anterior hasta que `/salud` responde bien en la nueva. Las migraciones no van incluidas: se aplican antes, con `pnpm db:migrar`.

## Instalar en el iPhone

1. Abre la dirección pública en Safari.
2. Toca Compartir y luego Agregar a Inicio.
3. Deja activado «Abrir como app web» y toca Agregar.
4. Ábrela desde el icono. Es normal que pida entrar otra vez, porque la app instalada guarda su sesión aparte de Safari.

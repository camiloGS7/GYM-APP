# App de gym

App personal para registrar entrenamientos y el agua del día. Se instala en el iPhone y también funciona en el computador.

Cada cuenta ve solo sus datos. En Ajustes creas tus ejercicios y armas tu rutina. Al entrenar, cada serie se guarda cuando la confirmas, y puedes cambiar un ejercicio por otro, dejarlo para después o anotar algo. El Historial muestra en un calendario qué días entrenaste y cuáles faltaste. Desde ahí corriges un día, registras uno que no anotaste o dices por qué faltaste.

Entre una serie y otra cuenta el descanso. Sin señal, la app abre igual: entrenas, anotas el agua, y todo se envía cuando vuelve. Las demás pestañas muestran la última copia.

También te avisa, aunque esté cerrada, el día que toca entrenar y mientras te falte agua para la meta.

Progreso muestra cuánto peso mueves en cada ejercicio, tus récords, cómo va la semana y tu peso corporal. Cuando ya toca subir de peso, la app te lo propone al entrenar. Y desde Ajustes te llevas todo en un archivo.

## Empezar

Hace falta Node 24, pnpm (`npm install -g pnpm@latest`) y una base de datos PostgreSQL 18. Esta app usa Neon.

1. `pnpm install` instala las dependencias.
2. `npm install -g neon@latest` y luego `neon link`, que pregunta cuál es tu proyecto.
3. `neon checkout desarrollo --create` crea la base de desarrollo, si no existe, y escribe sus direcciones en `.env.local`. Sin Neon, copia `.env.example` con ese nombre y complétalo.
4. En `.env.local` añade `BETTER_AUTH_SECRET`. `.env.example` dice cómo crear el valor.
5. Si la base está vacía, `pnpm db:migrar` crea las tablas, `pnpm usuario` crea tu cuenta y `pnpm ejemplos` le pone datos de ejemplo.
6. `pnpm dev` abre la app en http://localhost:3000.

## Comandos

| Comando | Para qué |
| --- | --- |
| `pnpm dev` | Trabajar: la página se actualiza al guardar |
| `pnpm test` | Correr las pruebas |
| `pnpm lint` | Buscar errores en el código |
| `pnpm build` | Construir la versión de producción; también revisa los tipos |
| `pnpm start` | Abrir la versión construida |
| `pnpm usuario` | Crear una cuenta, o cambiar el nombre, el correo o la contraseña de una |
| `pnpm copia` | Guardar una copia de la base real |
| `pnpm copia:restaurar copias/<archivo>.json` | Volver a una copia |
| `pnpm ejemplos` | Crear los datos de ejemplo, o rehacerlos con las fechas de hoy |
| `pnpm ejemplos:borrar` | Borrar los ejemplos sin tocar lo tuyo |
| `pnpm db:generar`, `db:planear` y `db:migrar` | Cambiar el modelo de datos, como se explica abajo |

Estos comandos usan la base de desarrollo. Con `--produccion` al final, usan la real: `pnpm usuario --produccion`. La excepción es `pnpm copia`, que siempre copia la real.

## Dónde está cada cosa

- `src/app`: las páginas. Cada carpeta es una dirección; las que llevan paréntesis solo agrupan.
- `src/app/api`: adonde la pantalla envía cada serie y cada vaso de agua, y de donde trae lo nuevo de cada pestaña.
- `src/instrumentation.ts`: lo que hace el servidor al arrancar: pone el reloj de los avisos y se prepara para la primera visita.
- `src/app/sin-conexion`: lo que se abre cuando no hay señal y el service worker que lo guarda.
- `src/proxy.ts`: el portero. Decide qué se puede abrir sin sesión.
- `src/app/globals.css`: colores, letra y medidas.
- `src/app/icon.svg`: el icono. De él salen los PNG de `public` y `src/app/apple-icon.png`.
- `src/componentes`: piezas que comparten varias páginas.
- `src/lib`: las reglas, sin interfaz ni base de datos. Cada archivo `.test.ts` prueba al que tiene al lado.
- `src/servidor`: lo que lee y guarda en la base, valida los datos y comprueba la sesión. Nunca llega al navegador.
- `src/prisma`: el modelo de datos (`contract.prisma`), los tipos que salen de él y la conexión.
- `migrations`: los cambios que ha tenido la base, en orden.
- `scripts`: lo que hacen `pnpm usuario`, `pnpm copia`, `pnpm ejemplos` y `pnpm db:migrar`.
- `docs/modelo-de-datos.md`: por qué el modelo es así.

## Las cuentas

La app no tiene registro. Las cuentas se crean en la terminal: con `pnpm usuario --produccion`, las de la app publicada. El mismo comando cambia el nombre, el correo o una contraseña olvidada, sin tocar los datos.

Cada cuenta ve solo lo suyo. `exigirSesion()` devuelve quién eres, y con ese `id` se filtra cada consulta. La base no filtra sola: una consulta sin él mostraría los datos de todas las cuentas.

## La sesión

Al entrar, la base guarda una sesión y tu navegador recibe una cookie firmada. Desde ahí hay dos controles:

1. `src/proxy.ts` revisa la firma de la cookie en cada visita, sin ir a la base. Sin ella, te lleva a la pantalla para entrar. Una página nueva queda protegida sin hacer nada.
2. `exigirSesion()` pregunta a la base si la sesión sigue abierta y de quién es. **Toda función que lea o cambie datos empieza por ahí**, porque el portero no ve si una sesión se cerró, y una acción se puede llamar también desde una página abierta.

La sesión vence a los 90 días sin usar la app. «Cerrar sesión», en Ajustes, solo cierra la de ese dispositivo. Cambiar la contraseña con `pnpm usuario` cierra todas las de esa cuenta, y cambiar `BETTER_AUTH_SECRET`, las de todas.

## Cómo se guarda un cambio

### En Ajustes, en el Historial y en Progreso

Un botón de Guardar llama a una acción del servidor. Están en los archivos `acciones.ts` de esas carpetas, dentro de `src/app/(pestanas)`. Cualquiera puede llamarlas con datos inventados, sin pasar por la pantalla, así que todas siguen el mismo orden:

1. `exigirSesion()` dice de quién es la sesión.
2. `src/servidor/validar.ts` comprueba la forma de los datos: que haya de 1 a 20 series, que la fecha exista, que no sobre ni falte ningún campo.
3. Una función de `src/servidor` comprueba que lo que se va a cambiar sea de esa cuenta y lo guarda.
4. La pantalla pide los datos nuevos y los muestra a la vez que el aviso de que quedó guardado. De eso se encarga `src/app/(pestanas)/guardar.tsx`.

Sin conexión, Next.js espera y envía el cambio cuando vuelve. La pantalla lo avisa, y mientras tanto puedes irte a otra.

`pnpm test` falla si a una acción nueva se le olvida el primer paso.

### Al entrenar

Una serie se ve confirmada al instante y se guarda por detrás, para no hacerte esperar a la red:

1. La pantalla le pone un `id` y la añade a una cola, que envía los cambios de a uno y en orden. Está en `src/lib/cola.ts`.
2. `PUT /api/entrenamiento` la recibe, con los mismos tres primeros pasos de arriba. Cada envío lleva el plan del día, porque con la primera serie se crea el entrenamiento.
3. Si no se pudo guardar, la serie queda marcada y la app la envía otra vez cuando vuelve la conexión. Enviarla dos veces no la duplica, porque el `id` es el mismo.

Si abres en el Historial el entrenamiento de hoy, lo que corrijas va también por aquí. Los días anteriores usan una acción, como en Ajustes: ya no hay prisa, y así sabes si quedó guardado.

Al volver a la app se lee la base otra vez, así que también ves lo que hiciste en otro dispositivo. Encima van los cambios que todavía no llegan. Eso está en `src/lib/sincronizar.ts`.

Cambiar un ejercicio, reordenarlos, anotar y terminar van por la misma cola. El agua también, por `PUT /api/agua`.

El navegador guarda una copia de la cola y del entrenamiento abierto, aparte para cada cuenta. Si la página se cierra o se recarga antes de guardar, al volver se recuperan y se envían. De eso se encarga `src/lib/recuerdo.ts`. La app no deja cerrar la sesión hasta que todo esté guardado.

El descanso no se guarda en la base. Solo se recuerda a qué hora termina, para que siga bien aunque bloquees el teléfono.

## Cómo abre al instante

Preguntarle a la base toma tiempo, más si llevaba un rato dormida. Por eso cada pestaña muestra primero la copia que quedó en el navegador y pide lo nuevo por detrás. Esa idea se llama *stale-while-revalidate*: lo guardado de una vez, mientras se comprueba.

1. Al abrir la app, la página trae lo que leyó el servidor. Al volver a ella se pide solo lo de la pestaña en la que estás, a `/api/hoy`, `/api/historial`, `/api/progreso` o `/api/ajustes`. Eso está en `llegada.tsx` y `lector.ts`, dentro de `src/app/(pestanas)`.
2. Lo que llega entra a la memoria de la app (`src/lib/memoria.ts`), de donde dibujan todas las pantallas, y reemplaza la copia. Si se pidió antes que lo que ya hay, se ignora.
3. En la pantalla solo se funde lo que cambió (`fundir.ts`), sin saltos.
4. Si la base no responde, se queda la copia y la app insiste. Desde el segundo intento fallido lo dice.
5. Al guardar algo en una pestaña se descarta su copia, para que no veas por un momento lo de antes.

En el servidor ayudan tres cosas. Está cerca de la base, los dos en el este de Estados Unidos. Deja abierta la conexión con ella cuatro minutos y medio, porque abrir otra tarda más que leer una pantalla (`src/prisma/db.ts`). Y al arrancar se hace a sí mismo la primera visita, que es la más lenta (`src/instrumentation.ts`).

## Sin conexión

Hacen falta dos cosas, y cada una se guarda por su lado:

- **La app.** La primera vez que la abres con señal, el navegador instala un service worker (`src/app/sin-conexion/service-worker.ts`). Es un programa que queda entre la app y la red. Guarda la pantalla `/sin-conexion` con sus archivos, que son iguales para todos, y la abre si el servidor no responde en 2 segundos.
- **Tus datos.** Cada vez que se lee la base, el navegador copia lo que llegó. Lo de Hoy es el cuaderno: la rutina, los ejercicios con sus últimas marcas y la mejor, los días que entrenaste y el agua. Con él la app sabe qué toca hoy y los días que siguen, qué debes recuperar, cómo va la racha y si acabas de hacer un récord. Eso está en `src/lib/cuaderno.ts`. Las otras tres pestañas tienen cada una su copia (`src/lib/copias.ts`).

Sin señal, Hoy y Entrenamiento funcionan completos. En el Historial, en Progreso y en tu rutina y tu catálogo ves la última copia, con lo que hayas entrenado en ese dispositivo. Para abrir un día, exportar o cambiar algo de ahí hace falta conexión. Cuando vuelve, la cola se envía y la app se carga de nuevo; si estás entrenando, espera a que salgas de esa pantalla.

Al cerrar la sesión se borran de ese navegador todas las copias.

El service worker solo se instala en la versión construida, no con `pnpm dev`.

## Los avisos

Hay dos: el de entrenar, si ese día toca y todavía no has empezado, y el de agua, mientras no cumplas la meta. En Ajustes, Avisos, cambias las horas o los apagas. El permiso se da en cada dispositivo.

Llegan con la app cerrada porque los entrega el servicio del navegador, que en el iPhone es el de Apple. Eso se llama Web Push:

1. Al dar el permiso, el navegador le pide a su servicio una dirección. La app la guarda en la base, con las claves para cifrar lo que se le envíe.
2. Cuando el servidor arranca, pone un reloj que lo despierta a la hora del próximo aviso (`src/servidor/reloj.ts`). Mientras tanto, la base puede dormir.
3. A esa hora mira cómo va tu día y decide si hace falta avisarte (`src/servidor/avisos.ts`). Las reglas están en `src/lib/avisos.ts`.
4. Cifra el aviso, lo firma y se lo entrega al servicio (`src/servidor/envio.ts`), que lo lleva a tu dispositivo. El servicio sabe a dónde va, pero no qué dice.
5. El iPhone lo muestra por su cuenta. En los demás navegadores lo muestra el service worker.

Las claves para firmar salen de `BETTER_AUTH_SECRET`, así que no hay que guardar otra.

Al cerrar la sesión dejan de llegar a ese dispositivo. Cuando entres otra vez, actívalos de nuevo.

En el iPhone hacen falta iOS 16.4 o posterior y la app instalada. Con `pnpm dev` no se pueden activar, porque ahí no hay service worker.

## Progreso

Ninguna gráfica ni récord se guarda: salen de las series que confirmaste. El servidor envía todas y el navegador hace las cuentas, con las mismas reglas que usa al entrenar. Están en `src/lib/progreso.ts` y `src/lib/marcas.ts`.

La gráfica es un SVG propio (`src/componentes/grafica.tsx`), sin librería. Se recorre con el dedo, con el ratón o con las flechas del teclado, y un lector de pantalla lee cada punto.

## Exportar

Ajustes, Exportar a CSV, escribe tus series, el agua, tus medidas y tus faltas en una sola tabla (`src/lib/exportar.ts`). Va separada con punto y coma y con coma en los decimales, que es como la abre Excel en español.

En el teléfono se abre el menú de compartir, y en el computador se descarga. En el iPhone no se descarga porque, en una app instalada, eso deja una pantalla de la que solo se sale cerrando la app.

Sirve para leer tus datos en otra parte. Para poder volver atrás está `pnpm copia`.

## La base de datos

Hay dos, en el mismo proyecto de Neon. En la de desarrollo puedes probar lo que quieras sin tocar tus datos.

| Base | Rama en Neon | Archivo | Quién la usa |
| --- | --- | --- | --- |
| De desarrollo | `desarrollo` | `.env.local` | La app en tu computador y los comandos |
| Real | `production` | `.env.produccion` | `pnpm copia` y los comandos con `--produccion`. La app publicada tiene la dirección en Railway |

`neon checkout desarrollo` escribe el primer archivo. `neon env pull --branch production --file .env.produccion`, el segundo. Llevan la contraseña de la base, así que nunca se suben. Cada uno tiene dos direcciones:

- `DATABASE_URL` es la de la app. Pasa por un intermediario que reparte las conexiones.
- `DATABASE_URL_UNPOOLED` es la directa, para las migraciones.

`neon branches reset desarrollo --parent` vuelve a llenar la de desarrollo con los datos reales y borra lo que hayas probado en ella.

En cada base viven dos grupos de tablas. Las de los entrenamientos las maneja Prisma. Las de las cuentas y las sesiones, en el esquema `auth`, las maneja Better Auth. `pnpm db:migrar` pone al día las dos.

### Cambiar el modelo

1. Edita `src/prisma/contract.prisma` y corre `pnpm db:generar`, que actualiza los tipos.
2. `pnpm db:planear --name agregar-peso` escribe la migración en `migrations`. Al final muestra el SQL: léelo.
3. `pnpm db:migrar` la aplica en la base de desarrollo. Prueba ahí la app.
4. `pnpm db:migrar --produccion` guarda una copia de la base real y la aplica en ella. Hazlo cuando nadie esté usando la app: durante unos segundos puede tardar o mostrar un error.

Una migración que ya se aplicó no se edita ni se borra. Para corregirla se crea otra.

### Copias de seguridad

Neon solo deja volver 6 horas atrás. `pnpm copia` guarda en `copias/` las cuentas y todos los datos de la base real, menos las sesiones y los dispositivos que reciben avisos.

Una copia tiene correos y huellas de contraseñas: no la compartas. Git ignora esa carpeta, así que las copias están solo en este computador. Guarda alguna también en otro sitio que sea tuyo.

Para volver a una:

1. `pnpm copia:restaurar copias/<archivo>.json` la pone en la base de desarrollo. Abre la app en tu computador y mira que esté lo que buscas.
2. El mismo comando con `--produccion` la pone en la real. Pide confirmarlo y antes guarda otra copia.

Restaurar cambia todo lo que hay en la base por lo que hay en la copia. Después toca entrar otra vez en cada dispositivo y activar ahí los avisos. Una base nueva necesita primero sus tablas: `pnpm db:migrar`.

## Verla en el iPhone sin publicarla

1. En el computador: `pnpm build` y después `pnpm start --port 3001`.
2. Con el iPhone en la misma red, abre en Safari `http://IP:3001`. La IP del computador es la «Dirección IPv4» de tu Wi-Fi o de tu Ethernet en `ipconfig`. Las de una VPN o de adaptadores virtuales no sirven.

Así la contraseña viaja sin cifrar por esa red, porque la dirección es `http`. Hazlo solo en la de tu casa.

Por `http` el iPhone tampoco deja instalar el modo sin conexión, recibir avisos ni mantener la pantalla encendida en el descanso. Eso se prueba en la app publicada.

## Publicar en Railway

1. En https://railway.com/new elige **Deploy from GitHub repo** y este repositorio.
2. Abre el servicio y, en **Variables**, añade estas dos y pulsa **Deploy**:
   - `DATABASE_URL`, con el valor de `.env.produccion`, sin las comillas.
   - `BETTER_AUTH_SECRET`, con uno nuevo, creado como dice `.env.example`. Tu cuenta es la misma, porque está en la base.
3. En **Settings**:
   - Elige la región US East (Virginia), la más cercana a Bogotá y a la base.
   - Añade un healthcheck de tipo HTTP con la ruta `/salud`.
   - Deja **Serverless** apagado, como viene. Con él, el servidor se duerme cuando nadie lo usa y los avisos no saldrían.
   - En **Networking**, pulsa **Generate Domain** para crear la dirección pública.

Si falta una variable o está mal escrita, `/salud` responde con un error que dice cuál. Con el healthcheck, esa versión no se publica y el motivo queda en sus **Deploy Logs**.

Después, cada `git push` a `main` publica la versión nueva. Railway mantiene la anterior hasta que `/salud` responde bien en la nueva. Las migraciones no van incluidas: se aplican antes, con `pnpm db:migrar --produccion`.

## Instalar en el iPhone

1. Abre la dirección pública en Safari.
2. Toca Compartir y luego Agregar a Inicio.
3. Deja activado «Abrir como app web» y toca Agregar.
4. Ábrela desde el icono. Es normal que pida entrar otra vez, porque la app instalada guarda su sesión aparte de Safari.
5. Deja Hoy abierta unos segundos con señal. Desde ahí ya abre sin conexión.
6. En Ajustes, Avisos, toca Activar avisos y permite las notificaciones.

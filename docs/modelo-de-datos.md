# Modelo de datos

Aprobado el 27 de diciembre de 2026 con el plan de la versión 1. Ese mismo día se le añadió el dueño de cada dato; el 28, con la versión 2, el agua; y el 29, los avisos con la versión 3 y el peso corporal con la 4. Este documento explica el porqué. El modelo completo, que es el que manda, está en [`src/prisma/contract.prisma`](../src/prisma/contract.prisma).

## Las dos ideas centrales

**Separar lo planeado de lo que pasó.** Si vivieran en la misma tabla, cambiar la rutina en marzo reescribiría lo que hiciste en febrero.

| Bloque | Qué responde | Tablas |
| --- | --- | --- |
| Catálogo | Qué ejercicios existen | `Ejercicio` |
| Lo planeado | Qué toca cada día | `Rutina`, `DiaRutina`, `EjercicioRutina` |
| Lo que pasó | Qué hiciste | `Entrenamiento`, `EjercicioEntrenamiento`, `Serie`, `MotivoFalta` |
| Tu cuerpo | Cuánto pesas y cuánto mides | `Medicion` |
| Agua | Cuánta tomaste | `Toma`, `AjustesAgua`, `Envase` |
| Avisos | Cuándo avisarte y en qué dispositivos | `AjustesAvisos`, `Dispositivo` |

**No guardar lo que se puede calcular.** Las faltas, la racha, los récords, las gráficas y el agua que llevas hoy salen de estas tablas cuando se necesitan. Si corriges un día pasado, una racha guardada quedaría mal; una calculada se corrige sola.

## De quién es cada dato

`Ejercicio`, `Rutina`, `Entrenamiento`, `MotivoFalta`, `Medicion`, `Toma`, `AjustesAgua` y `AjustesAvisos` llevan `usuarioId`, que señala una cuenta. Otras cinco tablas cuelgan de una de esas, y `Dispositivo`, de una sesión, que ya es de una cuenta. Así una fila nunca puede decir dos dueños distintos.

- Lo que no se repite, no se repite dentro de una cuenta. Dos personas pueden tener su propia "Prensa" y entrenar el mismo día.
- La base no guarda nada sin dueño ni deja borrar una cuenta que tenga datos.
- La base no sabe quién pregunta. Que nadie vea lo de otra cuenta lo cuida el código: `exigirSesion()` dice quién eres y cada consulta filtra por ese `id`.
- La base tampoco comprueba que un ejercicio puesto en tu rutina sea tuyo. Eso lo valida el código al guardar.

## Diagrama

```mermaid
erDiagram
  Usuario ||--o{ Rutina : "dueño de"
  Usuario ||--o{ Ejercicio : "dueño de"
  Usuario ||--o{ Entrenamiento : "dueño de"
  Usuario ||--o{ MotivoFalta : "dueño de"
  Usuario ||--o{ Medicion : "dueño de"
  Usuario ||--o{ Toma : "dueño de"
  Usuario ||--o| AjustesAgua : "dueño de"
  AjustesAgua ||--|{ Envase : tiene
  Usuario ||--o| AjustesAvisos : "dueño de"
  Usuario ||--o{ Sesion : abre
  Sesion ||--o| Dispositivo : "recibe avisos en"
  Rutina ||--|{ DiaRutina : tiene
  DiaRutina ||--o{ EjercicioRutina : planea
  Ejercicio ||--o{ EjercicioRutina : "está en"
  Ejercicio ||--o{ EjercicioEntrenamiento : "se hizo en"
  Ejercicio |o--o{ EjercicioEntrenamiento : "sustituido en"
  Entrenamiento ||--o{ EjercicioEntrenamiento : incluye
  EjercicioEntrenamiento ||--o{ Serie : registra
  Usuario {
    texto id PK
  }
  Rutina {
    texto usuarioId FK
    fecha vigenteDesde UK "por cuenta"
  }
  DiaRutina {
    entero diaSemana
    texto nombre
    booleano esDescanso
  }
  EjercicioRutina {
    entero orden
    entero series
    entero repsMin
    entero repsMax
  }
  Ejercicio {
    texto usuarioId FK
    texto nombre UK "por cuenta"
    enum grupo
    decimal saltoKg
    texto nota
  }
  Entrenamiento {
    texto usuarioId FK
    fecha fecha UK "por cuenta"
    fecha cubreFecha UK "por cuenta"
    instante iniciadoEn
    instante terminadoEn
  }
  EjercicioEntrenamiento {
    uuid ejercicioId FK
    uuid sustituyeAId FK
    entero orden
    texto nota
  }
  Serie {
    entero numero
    decimal pesoKg
    entero repeticiones
    entero rir
    instante confirmadaEn
  }
  MotivoFalta {
    texto usuarioId PK, FK
    fecha fecha PK
    enum motivo
    texto detalle
  }
  Medicion {
    texto usuarioId PK, FK
    fecha fecha PK
    decimal pesoKg
    decimal cinturaCm
    decimal pechoCm
    decimal brazoCm
    decimal musloCm
  }
  Toma {
    texto usuarioId FK
    fecha fecha
    entero ml
    instante tomadaEn
  }
  AjustesAgua {
    texto usuarioId PK, FK
    entero metaEntreno
    entero metaDescanso
  }
  Envase {
    texto usuarioId FK
    entero orden
    texto nombre
    entero ml
  }
  AjustesAvisos {
    texto usuarioId PK, FK
    booleano entreno
    hora entrenoHora
    booleano agua
    hora aguaDesde
    hora aguaHasta
    entero aguaCada
  }
  Sesion {
    texto id PK
    texto userId FK
    instante expiresAt
  }
  Dispositivo {
    texto sesionId PK, FK
    texto endpoint UK
    texto p256dh
    texto auth
    texto origen
    instante avisadoHasta
    instante caducoEn
  }
```

## Por qué cada tabla es así

### `Ejercicio`

- `nota` es la fija, como "asiento en 4". La de un día concreto va en `EjercicioEntrenamiento`.
- `archivadoEn` oculta un ejercicio sin perder su historial. La base impide borrar uno que ya usaste.
- `saltoKg` es cuánto cambian el peso los botones − y +. Empieza en 2,5.
- `usaPeso` en falso quita el campo de peso, por ejemplo en dominadas.
- El nombre no se puede repetir en tu cuenta, aunque cambien las mayúsculas.

### `Rutina`, `DiaRutina` y `EjercicioRutina`

- Cada fila de `Rutina` es una versión del plan semanal, válida desde `vigenteDesde` hasta que empieza la siguiente. Para saber qué tocaba un día se busca la última versión que ya había empezado.
- Cada versión tiene sus siete días, y cada día su propia lista de ejercicios.
- Editar la rutina crea una versión que vale desde hoy. Si hoy ya entrenaste, vale desde mañana, para que el día que hiciste conserve su plan. Si ya había una que empezaba en esa fecha, la reemplaza.
- Un día de descanso conserva sus ejercicios, por si vuelves a entrenar ese día.
- La primera versión marca desde cuándo se cuentan las faltas.

### `Entrenamiento`

- `fecha` es el día en que entrenaste y `cubreFecha`, el día programado que cumple. Solo son distintas cuando recuperas una falta.
- Las dos son únicas en cada cuenta: hay como máximo un entrenamiento por día y una falta no se recupera dos veces.
- `nombre` copia el del plan ("Pierna"), para que el historial no dependa de la rutina.
- La fila se crea con la primera serie que confirmas y se borra si quitas la última. Tocar "Empezar entrenamiento" no guarda nada.
- `iniciadoEn` queda vacío si registras el día después: no se sabe cuánto duró.

### `EjercicioEntrenamiento`

- `ejercicioId` es el que hiciste y `sustituyeAId`, el que estaba planeado. Cada ejercicio conserva sus propias marcas y la rutina no se toca.
- Con la primera serie se copian todos los ejercicios del día, con sus series y repeticiones objetivo. Así un cambio de rutina no altera un entrenamiento en curso.
- Si lo cambias cuando ya llevabas series, quedan los dos: el primero, con las que hiciste, y el otro, con las que faltaban.
- `orden` es el orden en que los haces. Cambia si dejas uno para después.
- `nota` es la de ese día.

### `Serie`

- El teléfono crea el `id`. Si falla la señal y la envía dos veces, la base reconoce el `id` y no la duplica. Eso se llama idempotencia.
- `numero` solo da el orden. Si quitas la segunda de tres quedan la 1 y la 3, y la pantalla las muestra como 1 y 2.
- `pesoKg` es un decimal exacto, así que sumar pesos no acumula errores de redondeo.
- `pesoKg` y `rir` pueden quedar vacíos. Vacío significa "no lo anoté", que no es lo mismo que cero.

### `MotivoFalta`

- Solo guarda el motivo. Que hubo falta se calcula: un día programado, sin entrenamiento y con la semana terminada.
- El motivo no perdona la falta. Es para que después recuerdes qué pasó: la racha se corta igual.
- `detalle` es opcional. Si solo escribes un detalle, el motivo queda en "Otro".

### `Medicion`

- Hay como máximo una fila por día. Si anotas otra vez, corriges la de ese día.
- Cada medida puede quedar vacía, porque no siempre te mides todo. Vacío es "no la tomé" y la gráfica no inventa un punto.
- La base no guarda una fila vacía del todo. Borrar todas las medidas de un día borra la fila.
- Va aparte del entrenamiento: puedes pesarte un día que no entrenas.

### `Toma`

- Hay una fila por cada vez que tomas agua, no un total por día. Así, deshacer es borrar la última, y lo que anotas en dos dispositivos se suma en lugar de pisarse.
- El teléfono crea el `id`, como el de una serie: enviarla dos veces no la duplica.
- Guarda los `ml` y no el envase. Si después cambias el tamaño de tu botella, lo que ya tomaste sigue igual.

### `AjustesAgua` y `Envase`

- Guardan tus dos metas y los botones que ves en Hoy.
- Una cuenta que no los ha cambiado no tiene fila. Usa los de fábrica, que están en [`src/lib/agua.ts`](../src/lib/agua.ts).
- Al guardar se reemplazan todos los envases a la vez, en una transacción. Nada más los señala, así que no se pierde nada.

### `AjustesAvisos`

- Guarda a qué horas avisarte. Son de tu cuenta, así que valen en todos tus dispositivos.
- Como con el agua, una cuenta que no los ha cambiado no tiene fila y usa los de fábrica, que están en [`src/lib/avisos.ts`](../src/lib/avisos.ts).
- `aguaCada` son las horas entre un aviso de agua y el siguiente, de 1 a 6.

### `Dispositivo`

- Es un navegador donde activaste los avisos. `endpoint` es la dirección que le dio Apple, Google, Microsoft o Mozilla, y con `p256dh` y `auth` se cifra lo que se le envía.
- Cuelga de la sesión y no de la cuenta. Al cerrar la sesión, la base borra también esta fila: a un teléfono en el que ya no estás no le siguen llegando tus avisos.
- `avisadoHasta` dice hasta qué instante ya se envió lo que tocaba. Con eso, un aviso no sale dos veces aunque el servidor se reinicie.
- `caducoEn` se llena cuando el servicio responde que esa dirección ya no existe. La fila se queda para que la app, al abrirla ahí, sepa que tiene que pedir otra.
- `origen` es la dirección de la app en ese navegador, que es la que se abre al tocar el aviso.

## Fechas y horas

- `fecha`, `cubreFecha` y `vigenteDesde` son días de calendario, sin hora, calculados con `America/Bogota`.
- `iniciadoEn`, `terminadoEn`, `confirmadaEn`, `tomadaEn`, `avisadoHasta` y `caducoEn` son instantes, guardados en UTC.
- `entrenoHora`, `aguaDesde` y `aguaHasta` son horas de Bogotá, sin día. Cada día se convierten en un instante.
- El lunes a las 7:30 p. m. en Bogotá ya es martes en UTC. Por eso el día se calcula al guardar y no se deduce después de la hora en UTC.
- Un entrenamiento pertenece al día en que lo empezaste, aunque pase de medianoche. Un vaso de agua, al día en que lo tomas.

## Reglas que calcula el código

Las tres primeras están en [`src/lib/asistencia.ts`](../src/lib/asistencia.ts); las del calendario, en [`src/lib/historial.ts`](../src/lib/historial.ts); las de cambiar, posponer y resumir, en [`src/lib/entrenamiento.ts`](../src/lib/entrenamiento.ts); las de récords y peso sugerido, en [`src/lib/marcas.ts`](../src/lib/marcas.ts); y las de Progreso, en [`src/lib/progreso.ts`](../src/lib/progreso.ts). Cada archivo tiene sus pruebas al lado.

### Estado de un día

Gana la primera condición que se cumpla:

1. Un entrenamiento con series cubre ese día: hecho, o recuperado si lo hiciste otro día.
2. Es anterior a la primera rutina: sin datos.
3. El plan dice descanso, o ese día todavía no tiene ejercicios: descanso.
4. Es hoy o un día futuro: pendiente.
5. Su semana no ha terminado: por recuperar.
6. En otro caso: perdido.

### Racha

Se recorre hacia atrás desde hoy. Cada día programado hecho o recuperado suma 1. Se saltan los descansos, lo pendiente y lo que aún puedes recuperar. El primer día perdido la corta.

Ejemplo: faltas el lunes, no lo recuperas y entrenas martes, jueves, viernes y sábado. Hasta el domingo la racha sigue intacta. El lunes siguiente la falta vence y la racha queda en 4.

La mejor racha recorre todos los días desde tu primera rutina y se queda con la cuenta más larga.

### Recuperación

Un entrenamiento en un día de descanso puede cumplir una falta de la misma semana, de lunes a domingo. Es una falta por día de descanso.

### El calendario

El mes dice cuántos entrenamientos cumpliste de los que ya no tienen arreglo: "18 de 19". Lo pendiente y lo que todavía puedes recuperar no cuentan.

Cada día lleva el nombre de lo que hiciste. Si no lo hiciste, el del plan que valía ese día. Solo se abren los que tienen algo que mostrar: los hechos y las faltas.

### Registrar un día que pasó

Si entrenaste y no lo anotaste, el día aparece como falta. Al registrarlo puedes decir que fue ese mismo día o un descanso de después, en la misma semana y en el que no hayas entrenado. Hoy no se ofrece, porque lo de hoy se registra entrenando.

Las series llegan llenas con las de la última vez antes de ese día, para que solo corrijas lo que cambió. La pantalla envía qué día fue y las series. Qué tocaba lo busca el servidor ([`src/servidor/historial.ts`](../src/servidor/historial.ts)), que además vuelve a comprobar que sea una falta.

### Corregir y borrar

- Una serie de un día anterior se corrige con las mismas reglas que al entrenar, salvo una: si el entrenamiento ya no existe, no lo crea otra vez, porque pudiste borrarlo en otro dispositivo.
- Una serie que añades después lleva la hora de la última, para que la duración no cambie.
- Se puede borrar un entrenamiento completo, menos el de hoy. Ese puede tener series por enviar en el teléfono, que lo crearían otra vez.

### Guardar la rutina

Está en [`src/servidor/rutina.ts`](../src/servidor/rutina.ts). La pantalla envía cada día dos veces: como estaba cuando empezaste a editarlo y como lo dejaste.

1. El servidor bloquea la fila de tu cuenta. Si guardas a la vez en el teléfono y en el computador, el segundo espera a que termine el primero.
2. Compara el día que veías con el que hay ahora. Si ya no es el mismo, no guarda nada: la app te avisa, pone tus cambios encima de lo más reciente y te deja revisarlos. Eso se llama control de concurrencia optimista.
3. Escribe la versión completa, con sus siete días, en una sola transacción. Si algo falla a mitad de camino, queda la versión anterior.

### Guardar una serie

La pantalla no espera al servidor: muestra la serie confirmada y la envía por detrás. Eso se llama interfaz optimista. Los cambios sin guardar esperan en una cola ([`src/lib/cola.ts`](../src/lib/cola.ts)) y el servidor los recibe en [`src/servidor/entrenamiento.ts`](../src/servidor/entrenamiento.ts).

1. Bloquea la fila de tu cuenta, igual que al guardar la rutina. Si confirmas a la vez en dos dispositivos, quedan las dos series.
2. Busca el entrenamiento de ese día. Si no existe, lo crea con el plan que manda la pantalla, después de comprobar que los ejercicios sean tuyos.
3. Si ya hay una serie con ese `id`, la corrige. Si no, la añade al final de su ejercicio.

Los otros cambios del entrenamiento van por la misma cola:

- **Plan**, cuando cambias un ejercicio o dejas uno para después. El servidor deja los ejercicios como los ves. Quita los que ya no están, salvo que tengan series hechas en otro dispositivo: esos quedan al final.
- **Nota**. La fija se guarda en el ejercicio y la del día, en el entrenamiento. Si aún no hay series, la del día espera a la primera.
- **Terminar**, y volver a abrirlo.

Repetir un envío deja la base igual, así que la app puede insistir cuando no sabe si llegó. Al leer otra vez la base, manda lo que diga ella y encima van los cambios que siguen en la cola ([`src/lib/sincronizar.ts`](../src/lib/sincronizar.ts)).

El navegador guarda una copia de lo que falta por enviar ([`src/lib/recuerdo.ts`](../src/lib/recuerdo.ts)). Así, una recarga a mitad del entrenamiento no pierde nada. La copia es de cada cuenta: si en ese navegador entra otra, ni la ve ni la envía.

El agua va por la misma cola. Solo tiene dos cambios, tomar y deshacer, y el servidor los recibe en [`src/servidor/agua.ts`](../src/servidor/agua.ts).

### Saber qué toca sin preguntarle a la base

El servidor no envía la pantalla Hoy ya resuelta, sino el cuaderno ([`src/lib/cuaderno.ts`](../src/lib/cuaderno.ts)): las versiones de tu rutina, los ejercicios de cada día, tu catálogo con las dos últimas veces que hiciste cada uno y tu mejor marca, los días que entrenaste con lo que levantaste en cada uno, y el agua de hoy. Con eso, el teléfono calcula lo demás: qué toca, qué debes recuperar, cuánto va la racha y si una serie es un récord.

Son las mismas reglas de arriba y el mismo código, así que con señal y sin ella el resultado es igual. Lo que haces se anota en el cuaderno, y por eso mañana la racha y las marcas salen bien aunque la base no haya respondido.

Cuando llega un cuaderno nuevo, reemplaza al anterior y encima van los cambios que siguen en la cola. Si llega uno más viejo, se ignora.

El Historial, Progreso y Ajustes también dejan una copia en el navegador ([`src/lib/copias.ts`](../src/lib/copias.ts)), y es lo primero que ves al abrirlos. Cada una dice a qué hora se leyó. Si después entrenaste en ese dispositivo, lo que hiciste se suma a la copia con las mismas reglas, así que no hay que esperar a la base para verlo. Lo que se leyó más tarde no se toca, porque ya lo trae o lo corregiste.

### Meta de agua

Un día con entrenamiento usa la meta de entreno y uno de descanso, la otra. Un descanso en el que recuperas una falta pasa a la de entreno con la primera serie.

### Descanso

Al confirmar una serie empiezan 2 minutos, iguales para todos los ejercicios, salvo si era la última del día o si solo corregías una. No se guarda en la base: es de este dispositivo. Se recuerda la hora en que termina y no cuánto falta, porque con el teléfono bloqueado el navegador deja de contar.

### Cuándo avisar

Las reglas están en [`src/lib/avisos.ts`](../src/lib/avisos.ts) y el servidor las aplica en [`src/servidor/avisos.ts`](../src/servidor/avisos.ts).

- El de entrenar sale a su hora si ese día tiene plan y todavía no has confirmado ninguna serie. Dice qué toca y con qué empiezas.
- El de agua sale mientras vayas por debajo de la meta de ese día. Dice cuánta llevas.
- Si el servidor estaba reiniciándose, el aviso sale con hasta 30 minutos de retraso. Después ya no.
- Si el teléfono estaba apagado, el de entrenar le llega hasta medianoche y el de agua, hasta la hora del siguiente.
- Antes de enviarlo se anota en `avisadoHasta`, y solo si nadie lo anotó primero. Al publicar una versión hay dos servidores durante un momento, y así te llega uno y no dos.

Lo que lleves sin enviar en el teléfono no cuenta: el servidor solo conoce lo que ya se guardó.

### Cambiar un ejercicio

La app ofrece los de tu catálogo que trabajan el mismo músculo, si no están ya en el entrenamiento ni archivados. Primero, el que estaba planeado; luego, los que ya has hecho.

### Resumen

- Los minutos van desde que empiezas hasta la última serie. Si terminas en la casa, el camino no cuenta.
- Los kilos levantados suman peso por repeticiones. Si nada llevaba peso, se cuentan las repeticiones.
- Se comparan con los de la última vez que hiciste el mismo día, como "Pierna". Si levantaste menos porque hiciste menos series, o porque usaste más peso, lo dice: no siempre es ir para atrás.

### Récord

Una serie es un récord si su peso supera al más alto que habías levantado en ese ejercicio. Si el ejercicio no usa peso, cuentan las repeticiones. La primera vez que lo haces no es un récord, porque no hay con qué comparar.

Se celebra al confirmar una serie nueva, no al corregir. Si el teléfono no conoce tu mejor marca, no anuncia nada: es mejor callar que felicitarte por algo que no fue.

### Cuándo subir de peso

La app propone subir cuando la última vez llegaste al máximo de repeticiones en todas las series del plan, con tu peso más alto de ese día. Propone el salto de ese ejercicio y volver al mínimo de repeticiones. Eso se llama progresión doble: primero subes repeticiones, después peso.

Es una propuesta. Solo cambia el peso si tocas Usar.

### La semana

- Un entrenamiento cuenta en la semana del día que cumple, no en la del día en que lo hiciste.
- La semana en curso se compara con los mismos días de la anterior. Contra la semana entera, hasta el domingo siempre parecería que vas perdiendo.
- Lo que haces sin peso no suma kilos. Por eso también se puede ver en series.

### Copiar un cambio a otro día

Si otro día tiene el mismo nombre, como dos días de "Pierna", la app ofrece hacer ahí el mismo cambio y muestra qué quedaría distinto. Copia solo lo que acabas de editar: si el jueves ya tenía otras series o un ejercicio de más, los conserva. La regla está en [`src/lib/rutina.ts`](../src/lib/rutina.ts).

### Precarga

Cada ejercicio muestra las series de la última fecha en que lo hiciste antes de hoy, sin importar el día de la semana ni la rutina.

## Casos difíciles

| Caso | Qué pasa |
| --- | --- |
| En marzo el lunes cambia de pierna a brazo | Los lunes de febrero usan la versión anterior y siguen mostrando pierna. |
| Faltas el jueves y recuperas el domingo | Se guarda un entrenamiento con `fecha` domingo y `cubreFecha` jueves. El jueves queda recuperado y suma a la racha. |
| La prensa está ocupada y haces sentadilla hack | Las series son de la hack y `sustituyeAId` apunta a la prensa. El próximo día de prensa ves tu última marca de prensa. |
| Llevas una serie de prensa y te pasas a la hack | La prensa queda con una serie y la hack, con las dos que faltaban. El día sigue teniendo las mismas. |
| La prensa está ocupada y prefieres esperar | Pasa a ir después del que sigue, y la app te la recuerda. La rutina no cambia. |
| "Asiento en 4" y "hoy me molestó el hombro" | La primera nota es del ejercicio y sale siempre. La segunda es solo de ese entrenamiento. |
| Registras el lunes lo que recuperaste el domingo | La falta pasa a recuperada y la racha se corrige sola. |
| Entrenaste un martes y no lo anotaste | Lo registras desde el Historial, aunque hayan pasado semanas. La falta desaparece y la racha se cuenta de nuevo. |
| Borras un día en el teléfono y lo corriges en el computador | La corrección no se guarda. La app te avisa y muestra el día como quedó. |
| Entrenas un día de descanso sin deber nada | Se ve en el calendario, pero no suma a la racha. |
| Archivas un ejercicio que está en tu rutina | Sale de la versión nueva y del catálogo. Las versiones anteriores y tu historial lo conservan. |
| Quitas la única serie que habías confirmado | El entrenamiento se borra y el día vuelve a estar sin hacer. |
| Cambias la rutina a mitad de un entrenamiento | Hoy sigues con el plan que copiaste al empezar. El cambio vale desde mañana. |
| Un día se llama "Pierna" y todavía no tiene ejercicios | Cuenta como descanso: no suma a la racha ni la corta. |
| Pasas dos días sin señal | El teléfono sabe qué toca cada día. Los dos entrenamientos esperan en la cola y se guardan cuando vuelve, cada uno en su fecha. |
| Abres Progreso sin señal al salir del gimnasio | Está la última copia, con lo que acabas de levantar ya sumado. |
| Tomas un vaso después de medianoche con la app abierta desde ayer | Cuenta para el día nuevo, que empieza en cero. |
| Tocas dos veces un vaso y solo tomaste uno | Deshacer quita el último. Puedes seguir hasta el primero del día. |
| Pones el aviso a una hora que hoy ya pasó | Llega desde mañana. |
| El servidor se reinicia justo a las 7:00 | El aviso sale cuando arranca, una sola vez. |
| Cierras la sesión en el teléfono | Ahí ya no llegan avisos. Al entrar otra vez, se activan de nuevo. |
| Haces dominadas, que no usan peso | Su gráfica y sus récords van en repeticiones. |
| Corriges una serie de hace un mes | Cambian solos la gráfica, los récords y esa semana. |
| Te pesas dos veces el mismo día | Queda la última. |
| Una semana no fuiste | La gráfica deja el espacio de esos días. La semana siguiente dice que no hay con qué comparar. |
| Borras los datos de ejemplo | Se van los ejemplos y se queda todo lo que usaste tú. |

## Datos de ejemplo

`Ejercicio`, `Rutina`, `Entrenamiento`, `MotivoFalta` y `Medicion` tienen la marca `esEjemplo`. El agua no: los ejemplos no traen. `pnpm ejemplos` los crea en una cuenta, salvo que ya tenga datos propios. `pnpm ejemplos:borrar` elimina esas filas y lo que depende de ellas, con estos cuidados:

- Un ejercicio de ejemplo que ya está en tu rutina o en un entrenamiento tuyo se queda y pasa a ser tuyo.
- Si editas un ejercicio o una medida de ejemplo, también pasan a ser tuyos.
- Si editas la rutina de ejemplo, la versión nueva es tuya y la anterior sigue siendo de ejemplo. Al borrar los ejemplos, tus faltas se cuentan desde la tuya.

## Lo que queda fuera

- **Usuarios y sesiones.** Los guarda Better Auth en su propio esquema, `auth`, dentro de la misma base: `user`, `account` (la huella de la contraseña), `session` y `verification`. Las crea `scripts/migrar.ts`. En `contract.prisma` solo se nombran `user` y `session`, para poder señalarlas, y Prisma nunca las cambia.
- **Calentamiento, ejercicios por tiempo y libras.** Los descartaste.
- **Un resumen guardado de tus series.** Progreso las lee todas cada vez. Con un año, unas 4.300, viajan 24 KB comprimidos y se ven en menos de un segundo. Si algún día pesa, las sumas las puede hacer la base.

## Qué se comprobó

- La primera migración se aplicó desde cero en Neon, con PostgreSQL 18: primero en una rama temporal y después en la base real. Prisma confirma que las tablas coinciden con el modelo.
- En la rama temporal pasaron 36 comprobaciones: los casos de la tabla anterior, la hora de Bogotá, el reenvío de una serie y los datos inválidos que la base debe rechazar.
- La segunda migración, la del dueño, se ensayó en una copia de la base real y después se aplicó en ella. El contenido de las ocho tablas quedó idéntico y ninguna fila quedó sin dueño. Con dos cuentas de prueba, cada una ve, crea y borra solo lo suyo.
- Guardar a la vez se ensayó en otra copia de la base real. Con dos días distintos quedaron los dos cambios, y con el mismo día el segundo recibió el aviso. Sin el bloqueo, uno de los dos fallaba.
- Guardar series se ensayó en otra copia de la base real. Diez a la vez quedaron todas, numeradas; la misma enviada cinco veces quedó una; y la primera del día desde dos dispositivos creó un solo entrenamiento.
- Cambiar, reordenar y confirmar a la vez desde varios dispositivos se ensayó en otra copia de la base real. Cada entrenamiento quedó con un solo orden y con todas sus series.
- Registrar, corregir y borrar el mismo día a la vez se ensayó en otra copia de la base real. Desde cinco pantallas quedó un solo entrenamiento, y uno borrado no volvió a aparecer. Con dos años de datos, el calendario abre igual de rápido.
- Restaurar se ensayó en una copia de la base real, con el mismo comando que se usaría en ella. Después de borrar datos a propósito, la base quedó idéntica a la real en 8 segundos. La copia que el comando guarda antes de empezar también sirve para deshacerlo.
- Borrar los datos de ejemplo se ensayó en esa misma copia, que ya tenía datos propios. No quedó ninguna fila de ejemplo y lo propio quedó idéntico.
- La migración del agua se ensayó en otra copia de la base real. Solo crea sus tres tablas, y lo que ya había quedó idéntico. El mismo vaso enviado ocho veces a la vez quedó una, doce distintos quedaron todos, y guardar los ajustes desde tres pantallas dejó completos los de la última.
- La migración de los avisos se ensayó en otra copia de la base real. Solo crea sus dos tablas, y lo que ya había quedó idéntico. Con tres servidores encendidos a la vez, a cada dispositivo le llegó un solo aviso. Entre un aviso y otro la base se durmió, y el siguiente salió 4 segundos después de su hora.
- La migración de las medidas se ensayó en otra copia de la base real. Solo crea su tabla, y lo que ya había quedó idéntico. La misma medida enviada ocho veces a la vez quedó una; seis distintas dejaron una sola, completa; y dos cuentas a la vez guardaron cada una lo suyo. La versión publicada siguió funcionando con la base nueva.
- Better Auth 1.7.32 y Prisma 8 funcionan en la misma base sin tocarse, también en Neon. Al crear las tablas de acceso en la base real, las otras ocho quedaron idénticas.

# Modelo de datos de la versión 1

Aprobado el 27 de diciembre de 2026 con el plan de la versión 1. Este documento explica el porqué. El modelo completo, que es el que manda, está en [`src/prisma/contract.prisma`](../src/prisma/contract.prisma).

## Las dos ideas centrales

**Separar lo planeado de lo que pasó.** Si vivieran en la misma tabla, cambiar la rutina en marzo reescribiría lo que hiciste en febrero.

| Bloque | Qué responde | Tablas |
| --- | --- | --- |
| Catálogo | Qué ejercicios existen | `Ejercicio` |
| Lo planeado | Qué toca cada día | `Rutina`, `DiaRutina`, `EjercicioRutina` |
| Lo que pasó | Qué hiciste | `Entrenamiento`, `EjercicioEntrenamiento`, `Serie`, `MotivoFalta` |

**No guardar lo que se puede calcular.** Las faltas, la racha y la última marca salen de estas tablas cuando se necesitan. Si corriges un día pasado, una racha guardada quedaría mal; una calculada se corrige sola.

## Diagrama

```mermaid
erDiagram
  Rutina ||--|{ DiaRutina : tiene
  DiaRutina ||--o{ EjercicioRutina : planea
  Ejercicio ||--o{ EjercicioRutina : "está en"
  Ejercicio ||--o{ EjercicioEntrenamiento : "se hizo en"
  Ejercicio |o--o{ EjercicioEntrenamiento : "sustituido en"
  Entrenamiento ||--o{ EjercicioEntrenamiento : incluye
  EjercicioEntrenamiento ||--o{ Serie : registra
  Rutina {
    fecha vigenteDesde UK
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
    texto nombre UK
    enum grupo
    decimal saltoKg
    texto nota
  }
  Entrenamiento {
    fecha fecha UK
    fecha cubreFecha UK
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
    fecha fecha PK
    enum motivo
    texto detalle
  }
```

## Por qué cada tabla es así

### `Ejercicio`

- `nota` es la fija, como "asiento en 4". La de un día concreto va en `EjercicioEntrenamiento`.
- `archivadoEn` oculta un ejercicio sin perder su historial. La base impide borrar uno que ya usaste.
- `saltoKg` es cuánto cambian el peso los botones − y +. Empieza en 2,5.
- `usaPeso` en falso quita el campo de peso, por ejemplo en dominadas.
- El nombre no se puede repetir, aunque cambien las mayúsculas.

### `Rutina`, `DiaRutina` y `EjercicioRutina`

- Cada fila de `Rutina` es una versión del plan semanal, válida desde `vigenteDesde` hasta que empieza la siguiente. Para saber qué tocaba un día se busca la última versión que ya había empezado.
- Cada versión tiene sus siete días, y cada día su propia lista de ejercicios.
- Editar la rutina crea una versión que vale desde hoy. Si hoy ya entrenaste, vale desde mañana, para que el día que hiciste conserve su plan.
- La primera versión marca desde cuándo se cuentan las faltas.

### `Entrenamiento`

- `fecha` es el día en que entrenaste y `cubreFecha`, el día programado que cumple. Solo son distintas cuando recuperas una falta.
- Las dos son únicas: hay como máximo un entrenamiento por día y una falta no se recupera dos veces.
- `nombre` copia el del plan ("Pierna"), para que el historial no dependa de la rutina.
- "Empezar entrenamiento" crea la fila, pero el día solo cuenta cuando tiene al menos una serie.

### `EjercicioEntrenamiento`

- `ejercicioId` es el que hiciste y `sustituyeAId`, el que estaba planeado. Cada ejercicio conserva sus propias marcas y la rutina no se toca.
- Las series y repeticiones objetivo se copian al empezar, para que un cambio de rutina no altere un entrenamiento en curso.

### `Serie`

- El teléfono crea el `id`. Si falla la señal y la envía dos veces, la base reconoce el `id` y no la duplica. Eso se llama idempotencia.
- `pesoKg` es un decimal exacto, así que sumar pesos no acumula errores de redondeo.
- `pesoKg` y `rir` pueden quedar vacíos. Vacío significa "no lo anoté", que no es lo mismo que cero.

### `MotivoFalta`

- Solo guarda el motivo. Que hubo falta se calcula: un día programado, sin entrenamiento y con la semana terminada.

## Fechas y horas

- `fecha`, `cubreFecha` y `vigenteDesde` son días de calendario, sin hora, calculados con `America/Bogota`.
- `iniciadoEn`, `terminadoEn` y `confirmadaEn` son instantes, guardados en UTC.
- El lunes a las 7:30 p. m. en Bogotá ya es martes en UTC. Por eso el día se calcula al guardar y no se deduce después de la hora en UTC.
- Un entrenamiento pertenece al día en que lo empezaste, aunque pase de medianoche.

## Reglas que calcula el código

Las tres primeras están en [`src/lib/asistencia.ts`](../src/lib/asistencia.ts), con sus pruebas al lado.

### Estado de un día

Gana la primera condición que se cumpla:

1. Es anterior a la primera rutina: sin datos.
2. Un entrenamiento con series cubre ese día: hecho, o recuperado si lo hiciste otro día.
3. El plan dice descanso: descanso.
4. Es hoy o un día futuro: pendiente.
5. Su semana no ha terminado: por recuperar.
6. En otro caso: perdido.

### Racha

Se recorre hacia atrás desde hoy. Cada día programado hecho o recuperado suma 1. Se saltan los descansos, lo pendiente y lo que aún puedes recuperar. El primer día perdido la corta.

Ejemplo: faltas el lunes, no lo recuperas y entrenas martes, jueves, viernes y sábado. Hasta el domingo la racha sigue intacta. El lunes siguiente la falta vence y la racha queda en 4.

### Recuperación

Un entrenamiento en un día de descanso puede cumplir una falta de la misma semana, de lunes a domingo. Es una falta por día de descanso.

### Precarga

Cada ejercicio muestra las series de la última fecha en que lo hiciste, sin importar el día de la semana ni la rutina.

## Casos difíciles

| Caso | Qué pasa |
| --- | --- |
| En marzo el lunes cambia de pierna a brazo | Los lunes de febrero usan la versión anterior y siguen mostrando pierna. |
| Faltas el jueves y recuperas el domingo | Se guarda un entrenamiento con `fecha` domingo y `cubreFecha` jueves. El jueves queda recuperado y suma a la racha. |
| La prensa está ocupada y haces sentadilla hack | Las series son de la hack y `sustituyeAId` apunta a la prensa. El próximo día de prensa ves tu última marca de prensa. |
| "Asiento en 4" y "hoy me molestó el hombro" | La primera nota es del ejercicio y sale siempre. La segunda es solo de ese entrenamiento. |
| Registras el lunes lo que recuperaste el domingo | La falta pasa a recuperada y la racha se corrige sola. |
| Entrenas un día de descanso sin deber nada | Se ve en el calendario, pero no suma a la racha. |
| Borras los datos de ejemplo | Se van los ejemplos y se queda todo lo que usaste tú. |

## Datos de ejemplo

`Ejercicio`, `Rutina`, `Entrenamiento` y `MotivoFalta` tienen la marca `esEjemplo`. `pnpm ejemplos` los crea, salvo que ya haya datos tuyos. `pnpm ejemplos:borrar` elimina esas filas y lo que depende de ellas, con dos cuidados:

- Un ejercicio de ejemplo que ya está en tu rutina o en un entrenamiento tuyo se queda y pasa a ser tuyo.
- Si editas algo de ejemplo, también pasa a ser tuyo.

## Lo que queda fuera

- **Usuarios y sesiones.** Los guarda Better Auth en su propio esquema, `auth`, dentro de la misma base: `user`, `account` (la huella de la contraseña), `session` y `verification`. No están en `contract.prisma`; las crea `scripts/tablas-acceso.ts`. Las tablas de este modelo no llevan `usuarioId` porque la app es para una sola persona; añadirlo después sería una migración.
- **Calentamiento, ejercicios por tiempo y libras.** Los descartaste para esta versión.
- **Agua, avisos y peso corporal.** Llegan en versiones posteriores, cada uno con su tabla.

## Qué se comprobó

- La primera migración se aplicó desde cero en Neon, con PostgreSQL 18: primero en una rama temporal y después en la base real. Prisma confirma que las tablas coinciden con el modelo.
- En la rama temporal pasaron 36 comprobaciones: los casos de la tabla anterior, la hora de Bogotá, el reenvío de una serie y los datos inválidos que la base debe rechazar.
- Better Auth 1.7.32 y Prisma 8 funcionan en la misma base sin tocarse, también en Neon. Al crear las tablas de acceso en la base real, las otras ocho quedaron idénticas.

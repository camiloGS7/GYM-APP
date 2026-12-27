# App de gym

PWA personal para registrar entrenamientos. Está lista para varias cuentas, aunque por ahora hay una. Quien la construye estudia ingeniería de software y quiere aprender: después de cada paso, explica qué se hizo, cómo probarlo y el concepto. Responde en español y sin emojis.

## Reglas técnicas

- Primero móvil (iPhone 15 Pro, 393 x 852), con safe areas y botones de al menos 44 x 44.
- Secretos solo en variables de entorno; nunca en el repositorio.
- Valida los datos en el servidor y protege todas las rutas con sesión.
- Cada dato tiene dueño: toda consulta filtra por el `id` que devuelve `exigirSesion()`. Si un id llega del navegador, comprueba que sea de esa persona antes de usarlo.
- Guarda fechas en UTC y calcula el día con America/Bogota.
- Pruebas para la lógica de qué toca hoy, faltas y racha.
- Antes de usar una librería, revisa su documentación actual.
- No avances a la siguiente versión sin que se pida.

El modelo de datos y el porqué de cada decisión están en `docs/modelo-de-datos.md`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

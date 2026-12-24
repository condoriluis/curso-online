# Cómo contribuir

1. Sal de la rama principal con una rama por cambio.
2. Escribe primero la prueba que falla; después, el arreglo de la causa.
3. Ejecuta las [comprobaciones](AGENTS.md#comprobar).
4. Abre un pull request con la plantilla. Entra con las comprobaciones en verde y la aprobación del dueño.

**Commits:** `tipo: qué cambia`, en español y un cambio por commit. Tipos: `feat`, `fix`, `perf`, `refactor`, `test`, `docs`, `ci`, `chore`.

**Base de datos:** cambia `prisma/schema.prisma` y crea la migración con `npm run db:migrate`. Debe funcionar mientras la versión anterior sigue en marcha: primero se agrega, después se quita.

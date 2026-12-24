# Instrucciones para trabajar en este repositorio

Plataforma de cursos online con varios instructores y panel de administración. Cobra en Bolivia, en bolivianos, por QR o transferencia. Todo el producto está en español.

## Antes de cambiar algo
1. Lee [el plan](docs/specs/04-plan.md): qué está hecho y qué sigue.
2. Lee la especificación del área en `docs/specs/` y las decisiones en `docs/adr/`.
3. Usa las palabras de [CONTEXT.md](CONTEXT.md).

## Dónde está cada cosa
| Ruta | Contenido |
|---|---|
| `src/app/` | Páginas y rutas. Leen datos y muestran; no deciden reglas |
| `src/modules/<área>/service.ts` | Reglas y escrituras. Reciben la base y la persona que actúa; comprueban su permiso |
| `src/modules/<área>/{rules,schemas,queries,actions}.ts` | Cálculos puros, validación, lecturas y puerta de entrada desde el navegador |
| `src/ui/` | Componentes. `kit.tsx` tiene los básicos; los colores están en `src/app/globals.css` |
| `src/jobs.ts` | Tareas de cada hora |
| `prisma/` | Modelo, migraciones y datos de ejemplo |
| `tests/`, `e2e/` | Pruebas de reglas y de navegador |
| `.devcontainer/` | Entorno de prueba en GitHub Codespaces |

## Comprobar
```bash
npm run lint && npm run typecheck && npm test && npm run build && npm run e2e
```
`npm run e2e` usa la última compilación: compila antes.

## Reglas que no se rompen
- El permiso se comprueba en el servicio, no solo en la página. Cada regla nueva trae la prueba de su acceso denegado.
- El dinero son enteros en centavos. El saldo es la suma de los asientos; un asiento no se edita ni se borra.
- Dar acceso, cobrar y asentar ganancias ocurren en una sola transacción, y repetirlas no tiene efecto.
- Una migración publicada no se modifica: se agrega otra.
- El repositorio es público: ni claves, ni datos reales, ni volcados.
- Solo lo necesario. No se agrega una función, dependencia o capa sin un requisito que la pida.
- Interfaz: WCAG 2.2 AA, desde 360 px, en claro y oscuro, con sus estados vacío y de error. Textos cortos, sin tecnicismos.
- El cambio actualiza su documentación en el mismo commit.

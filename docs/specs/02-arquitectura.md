# 02 · Arquitectura, datos y seguridad

## Stack propuesto
Versiones estables publicadas en npm al 2026-12-24.

| Pieza | Elección | Motivo |
|---|---|---|
| Web y servidor | Next.js 16.5 + React 19.3 | SEO en el catálogo y panel en una sola aplicación |
| Lenguaje | TypeScript 6.0, modo estricto | Ver nota de versiones |
| Estilos | Tailwind CSS 4.3 + componentes propios accesibles | Evita el aspecto de plantilla |
| Base de datos | PostgreSQL 16 o superior | Dinero e inscripciones exigen transacciones |
| ORM | Prisma 7.10 | Ver nota de versiones |
| Autenticación | Better Auth 1.7 | Sesiones en base de datos, Google y 2FA |
| Validación | Zod 4 | Un esquema para formulario y servidor |
| Archivos | Carpeta privada del servidor (`STORAGE_DIR`), fuera de `public` | Cada entrega comprueba el permiso; sin servicios externos para empezar |
| Video | MP4 o WebM desde la misma carpeta, con adelanto por rangos. No se convierte ni se adapta a la conexión | Funciona sin cuenta externa. Pasar a Cloudflare Stream cuando haga falta calidad adaptable |
| Trabajos en segundo plano | Cola sobre PostgreSQL | Correos, liberación de saldos y vencimientos sin otro servicio |
| Correo | Proveedor SMTP configurable | No atarse a uno |
| Despliegue | Imagen Docker con dos procesos: web y trabajos | Funciona en cualquier servidor o nube |
| Pruebas | Vitest + Playwright | Unidad, integración y flujos completos |

**Nota de versiones:** no se usa lo más nuevo en dos piezas, por compatibilidad declarada en npm: Better Auth 1.7 admite Prisma hasta la 7, y el linter admite TypeScript por debajo de 6.1. Se subirán a Prisma 8 y TypeScript 7 cuando ambos los admitan.

## Estructura
```
src/app/(publico)      inicio, catálogo, fichas, páginas
src/app/(auth)         acceso, registro, recuperación
src/app/aprender       biblioteca y reproductor
src/app/instructor     panel de instructor
src/app/admin          panel de administración
src/app/api            webhooks y subida de archivos
src/modules/<dominio>  reglas y acceso a datos: cursos, pedidos, pagos, aprendizaje...
src/ui                 sistema de diseño
prisma                 esquema, migraciones y datos de ejemplo
```
Las páginas no consultan la base directamente: llaman a `modules`, donde se comprueban los permisos.

## Modelo de datos
Detalle en [05-datos](05-datos.md).

## Pagos
Interfaz única `PaymentProvider` (crear cobro, crear y cancelar suscripción, verificar webhook, consultar estado, reembolsar), con un adaptador por pasarela. Se incluye transferencia o QR con comprobante validado por un administrador.

Webhook: verificar firma → registrar evento único → comprobar monto y moneda → en una transacción, marcar pagado, inscribir y asentar ganancias. Repetir el mismo evento no tiene efecto.

El acceso a una lección se decide en una sola función: muestra gratuita, compra vigente o suscripción activa con el curso incluido. Las renovaciones automáticas exigen una pasarela que las admita; con QR o transferencia, el alumno paga cada período.

## Seguridad
- Permiso comprobado en el servidor en cada lectura y escritura, incluida la propiedad del curso.
- Cookies HttpOnly, Secure y SameSite; 2FA obligatorio para administradores.
- Límite de intentos en acceso, registro, recuperación, cupones y subidas.
- Texto enriquecido saneado; CSP y demás cabeceras de seguridad.
- Subidas con tipo y tamaño verificados, y nombre generado por el servidor.
- Videos y recursos por `/api/archivos/[id]`, que comprueba el acceso en cada petición. Quien tiene acceso puede guardar una copia; esto no lo impide.
- Las subidas van en partes de 8 MB y se retoman tras un corte. El tipo se reconoce por el contenido, no por el nombre. Las portadas se vuelven a codificar, lo que elimina la ubicación de la foto.
- La carpeta de archivos es local: con más de un servidor hace falta un volumen compartido. Debe incluirse en las copias de seguridad.
- Secretos solo en variables de entorno. **El repositorio es público**: ni claves, ni datos reales, ni volcados.
- Exportación y eliminación de cuenta, conservando los registros contables exigidos.

## Calidad
- Core Web Vitals en verde en inicio, catálogo y ficha.
- WCAG 2.2 AA.
- SEO: metadatos, sitemap, datos estructurados de curso.
- CI: tipos, lint, pruebas y compilación en cada cambio.

## Trabajos en segundo plano
| Trabajo | Frecuencia |
|---|---|
| Enviar correos y avisos, con reintentos | Al encolarse |
| Conciliar pagos pendientes con la pasarela | Cada 15 minutos |
| Vencer suscripciones y plazos de gracia | Cada hora |
| Liberar saldos tras el plazo de reembolso | Diario |
| Repartir la suscripción entre instructores | Mensual |
| Borrar subidas abandonadas y sesiones vencidas | Diario |

Todos se pueden repetir sin duplicar efectos.

## Operación
- Entornos separados: local, prueba y producción, con claves distintas.
- Registros estructurados sin contraseñas, tokens ni datos de tarjeta.
- Alertas por errores, webhooks fallidos y cola atrasada; ruta de estado para monitoreo.
- Las migraciones se aplican antes de publicar y son compatibles con la versión anterior.

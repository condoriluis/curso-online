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
Se cobra en bolivianos por QR o transferencia. Quien compra envía el comprobante y un administrador lo aprueba tras verlo en su banco. No hay cobros automáticos: la suscripción se paga por período.

**Pasarela.** Las bolivianas entregan su documentación y claves con el contrato de comercio, así que no se incluye ninguna sin poder probarla. El punto de conexión ya existe: `POST /api/pagos/webhook`, activo solo si se define `PAYMENT_WEBHOOK_SECRET`.

| Parte | Contenido |
|---|---|
| Cuerpo | `{"eventId","number","amount","currency","reference"}`; `number` es el pedido y `amount` va en centavos |
| `x-fecha` | Segundos desde 1970; se rechaza con más de 5 minutos de diferencia |
| `x-firma` | HMAC-SHA256 en hexadecimal de `x-fecha` + `.` + cuerpo |
| Respuesta | `paid`, `duplicate`, `already-paid`, `mismatch` o `unknown-order` |

El adaptador de cada pasarela verifica su firma, traduce su aviso a este formato y lo reenvía. Aprobar un comprobante y recibir un aviso terminan en la misma función: marcar pagado, dar acceso y asentar ganancias en una sola transacción. Repetir un aviso no tiene efecto; un monto o moneda distintos no dan acceso y avisan a administración.

El reembolso del dinero se hace desde el banco; la plataforma registra la referencia, retira el acceso y revierte la ganancia.

El acceso a una lección se decide en una sola función: muestra gratuita, compra vigente o suscripción activa con el curso incluido. La vigencia de la suscripción se deduce de sus fechas, sin depender de un trabajo programado.

## Seguridad
- Permiso comprobado en el servidor en cada lectura y escritura, incluida la propiedad del curso.
- Cookies HttpOnly, Secure y SameSite; 2FA obligatorio para administradores.
- Además, por correo y cada 15 minutos: 20 contraseñas equivocadas y 3 mensajes de cada tipo.
- Límite de intentos en acceso, registro, recuperación, cupones y subidas.
- Texto enriquecido saneado; CSP y demás cabeceras de seguridad.
- Subidas con tipo y tamaño verificados, y nombre generado por el servidor.
- Videos y recursos por `/api/archivos/[id]`, que comprueba el acceso en cada petición. Un video solo se entrega al reproductor de este sitio, sin botón de descarga y con el correo del estudiante encima.
- Cada cuenta admite `MAX_DEVICES` sesiones abiertas a la vez (3 si no se indica). Al pasarse se cierra la más antigua, y con ella sus videos.
- **Límite conocido:** los videos no están cifrados (DRM). Alguien con acceso y conocimientos técnicos todavía puede copiarlos o grabar la pantalla. En iPhone, y con el control propio de Safari o Firefox, la pantalla completa no muestra la marca. Cerrar esto exige un servicio de video con DRM (ver ADR 0006).
- Las subidas van en partes de 8 MB y se retoman tras un corte. El tipo se reconoce por el contenido, no por el nombre. Las portadas se vuelven a codificar, lo que elimina la ubicación de la foto.
- La carpeta de archivos es local: con más de un servidor hace falta un volumen compartido. Debe incluirse en las copias de seguridad.
- La cuenta bancaria de cada instructor se cifra con AES-256-GCM y una clave derivada de `AUTH_SECRET`. Si ese secreto cambia, hay que volver a escribir las cuentas.
- Los CSV neutralizan las celdas que una hoja de cálculo tomaría por fórmulas.
- Secretos solo en variables de entorno. **El repositorio es público**: ni claves, ni datos reales, ni volcados.
- Una sesión de administración vence a las 12 horas; para seguir hay que repetir contraseña y código.
- Cada persona descarga sus datos y elimina su cuenta, con una sesión de menos de 30 minutos. Las ventas se conservan, sin su nombre ni su correo.
- Administrar exige entrar con contraseña y dos pasos: Google no sirve para esas cuentas.

## Calidad
- Core Web Vitals en verde en inicio, catálogo y ficha.
- WCAG 2.2 AA.
- SEO: metadatos, sitemap, datos estructurados de curso.
- CI: tipos, lint, pruebas y compilación en cada cambio.

## Trabajos en segundo plano
| Trabajo | Frecuencia |
|---|---|
| Enviar correos y avisos, con reintentos | Al encolarse |
| `npm run jobs`: vencer pedidos, recordar renovaciones, repartir suscripciones, enviar el resumen diario, borrar sesiones, códigos, avisos de hace un año y subidas a medias | Cada hora |
| Conciliar pagos pendientes, cuando haya pasarela | Cada 15 minutos |
| `scripts/respaldo.sh`: copia de la base y de los archivos | Diario |

Todos se pueden repetir sin duplicar efectos y se ponen al día si no corrieron. Los saldos se liberan solos: cada asiento lleva su fecha de disponibilidad.

## Operación
- Entornos separados: local, prueba y producción, con claves distintas.
- Registros estructurados sin contraseñas, tokens ni datos de tarjeta.
- `/api/salud` para el monitoreo. Despliegue, copias y restauración: [operación](../operacion.md).
- Las migraciones se aplican antes de publicar y son compatibles con la versión anterior.

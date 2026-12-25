# Lucho dev

![Logo de Lucho dev](public/logo.svg)

Academia online con varios instructores y panel de administración.

**Funciona hoy:** inicio, catálogo con búsqueda y filtros, fichas, clases de muestra, perfiles de instructor, autoría de cursos con video y revisión, área de estudio con avance, cuestionarios, notas, preguntas y certificados verificables, avisos, carrito, cupones, suscripciones y pagos en bolivianos por QR o transferencia con reembolsos, cuentas con verificación en dos pasos, solicitudes para enseñar y administración de usuarios, solicitudes, cursos destacados, categorías, auditoría, ganancias y retiros de instructores, reparto de suscripciones, reportes con CSV, moderación, marca, páginas y textos editables, descarga de datos y eliminación de cuenta.
**Para publicar falta** un servidor con dominio, un servicio de correo, tus datos de cobro y revisar los textos legales. Consulta la [guía de operación](docs/operacion.md) y el [plan](docs/specs/04-plan.md).

## Probar sin instalar nada
[Abre el proyecto en GitHub Codespaces](https://codespaces.new/condoriluis/curso-online) y espera unos minutos: instala, carga datos de ejemplo y abre el sitio en una dirección temporal que solo ves tú. Las cuentas y los correos aparecen en la terminal. Al terminar, detén el Codespace para no gastar tus horas gratuitas. Es solo para probar; para publicar sigue la [guía de operación](docs/operacion.md).

## Empezar en tu computadora
Necesitas Node.js 22.12 o superior y PostgreSQL 16 o superior. MySQL no sirve para este proyecto.

1. Crea en PostgreSQL una base llamada `curso`.
2. Copia `.env.example` como `.env` y completa `DATABASE_URL` y `AUTH_SECRET`.
3. Instala, prepara la base con datos de ejemplo e inicia:

```bash
npm install
```

```bash
npm run setup
```

```bash
npm run dev
```

Abre http://localhost:3000. Cuentas de ejemplo, todas con la contraseña `curso-demo-2026`:

| Cuenta | Correo |
|---|---|
| Administrador | admin@example.com |
| Instructora | marina@example.com |
| Estudiante | lucia@example.com |

El administrador debe activar la verificación en dos pasos antes de entrar al panel. Sin `SMTP_URL`, los correos se guardan en la carpeta `.mail`: abre el archivo y copia el enlace.

## Cargar un curso escrito en archivos
Un curso de texto y cuestionarios puede escribirse fuera del editor: una carpeta con `curso.json` (la ficha) y un archivo `.md` por módulo, en orden alfabético. El formato está al inicio de [`course-file.ts`](src/modules/authoring/course-file.ts).

```bash
npm run curso -- contenido/mi-curso marina@example.com
```

Queda como borrador de esa cuenta instructora: revísalo, súmale videos y envíalo a revisión. La carpeta `contenido/` no se sube al repositorio, que es público: guarda una copia aparte.

## Cobrar
1. En **Administrar, Cobros**, sube el QR de tu banco o completa los datos de la cuenta. Hasta entonces, las compras están cerradas.
2. Los datos de cobro del ejemplo son ficticios: cámbialos antes de publicar.
3. Cada comprobante aparece en **Pedidos**. Verifica en tu banco que el dinero llegó y apruébalo: el acceso se da en ese momento.
4. Programa cada hora los vencimientos, los recordatorios y el reparto de suscripciones:

```bash
npm run jobs
```

Para confirmar pagos sin revisión manual hace falta un contrato con una pasarela y su adaptador; el punto de conexión está en [02-arquitectura](docs/specs/02-arquitectura.md#pagos).

## Pagar a los instructores
1. Cada instructor guarda su cuenta y pide el retiro en **Ganancias**.
2. En **Administrar, Retiros**, pulsa **Empezar pago**, transfiere desde tu banco y márcalo como pagado con la referencia.

## Tu marca
En **Administrar, Contenido** cambias nombre, logo, color, contacto, inicio y páginas. Los textos de términos, privacidad y reembolsos son un punto de partida: hazlos revisar por un abogado antes de publicar.

## Pruebas
Define en `.env` `TEST_DATABASE_URL` y `E2E_DATABASE_URL` con dos bases **exclusivas**: se vacían en cada ejecución.

| Comando | Qué comprueba |
|---|---|
| `npm test` | Reglas, permisos y cambios simultáneos (aplica antes las migraciones a `TEST_DATABASE_URL`) |
| `npm run e2e` | Flujos completos en navegador; ejecuta antes `npm run build` |
| `npm run typecheck` y `npm run lint` | Tipos y estilo de código |

## Producción
La [guía de operación](docs/operacion.md) explica cómo publicar con Docker, hacer copias, restaurar y vigilar. Sin Docker:
- No cargues los datos de ejemplo. Aplica las migraciones con `npm run db:deploy`.
- Regístrate, confirma tu correo y ejecuta `npm run admin -- tu@correo.com` para ser administrador.
- Conserva `AUTH_SECRET`: cifra las cuentas bancarias de los instructores. Si lo cambias, tendrán que escribirlas otra vez.
- `CLIENT_IP_HEADER` debe ser una cabecera que tu proxy **sobrescriba**. Si el visitante puede enviarla, evitaría el límite de intentos.

## Documentación
1. [Producto](docs/specs/01-producto.md)
2. [Arquitectura y seguridad](docs/specs/02-arquitectura.md)
3. [UX/UI](docs/specs/03-ux-ui.md)
4. [Plan](docs/specs/04-plan.md)
5. [Datos](docs/specs/05-datos.md)
6. [Permisos y estados](docs/specs/06-permisos-y-estados.md)
7. [Pantallas](docs/specs/07-pantallas.md)
8. [Avisos y ajustes](docs/specs/08-avisos-y-ajustes.md)

Además: [operación](docs/operacion.md), [seguridad](SECURITY.md), [decisiones](docs/adr), [glosario](CONTEXT.md), [cómo contribuir](CONTRIBUTING.md) e [instrucciones para agentes](AGENTS.md).

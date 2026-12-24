# Curso Online

Plataforma de cursos online con varios instructores y panel de administración.

**Funciona hoy:** inicio, catálogo con búsqueda y filtros, fichas, clases de muestra, perfiles de instructor, autoría de cursos con video y revisión, área de estudio con avance, cuestionarios, notas, preguntas y certificados verificables, avisos, carrito, cupones, suscripciones y pagos en bolivianos por QR o transferencia con reembolsos, cuentas con verificación en dos pasos, solicitudes para enseñar y administración de usuarios, solicitudes, cursos destacados, categorías y auditoría.
**Falta:** retiros de instructores, reparto de suscripciones, moderación, foro y recompensas. Consulta el [plan](docs/specs/04-plan.md).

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

## Cobrar
1. En **Administrar, Cobros**, sube el QR de tu banco o completa los datos de la cuenta. Hasta entonces, las compras están cerradas.
2. Los datos de cobro del ejemplo son ficticios: cámbialos antes de publicar.
3. Cada comprobante aparece en **Pedidos**. Verifica en tu banco que el dinero llegó y apruébalo: el acceso se da en ese momento.
4. Programa cada hora los vencimientos y recordatorios:

```bash
npm run jobs
```

Para confirmar pagos sin revisión manual hace falta un contrato con una pasarela y su adaptador; el punto de conexión está en [02-arquitectura](docs/specs/02-arquitectura.md#pagos).

## Pruebas
Define en `.env` `TEST_DATABASE_URL` y `E2E_DATABASE_URL` con dos bases **exclusivas**: se vacían en cada ejecución.

| Comando | Qué comprueba |
|---|---|
| `npm test` | Reglas, permisos y cambios simultáneos (aplica antes las migraciones a `TEST_DATABASE_URL`) |
| `npm run e2e` | Flujos completos en navegador; ejecuta antes `npm run build` |
| `npm run typecheck` y `npm run lint` | Tipos y estilo de código |

## Producción
- No cargues los datos de ejemplo. Aplica las migraciones con `npm run db:deploy`.
- Regístrate, confirma tu correo y ejecuta `npm run admin -- tu@correo.com` para ser administrador.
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

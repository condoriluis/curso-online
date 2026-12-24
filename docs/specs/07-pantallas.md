# 07 · Pantallas

## Pública
| Ruta | Contenido y acciones |
|---|---|
| `/` | Buscador, categorías, destacados, demos, cómo funciona, instructores, reseñas, planes, preguntas |
| `/cursos` | Filtros, orden, resultados y paginación |
| `/cursos/[slug]` | Muestra, resultados, temario, demo, instructores, reseñas, compra o suscripción |
| `/categorias/[slug]` | Presentación y cursos de la categoría |
| `/instructores/[slug]` | Biografía, cursos y valoración |
| `/planes` | Qué incluye, precio, período, renovación y cancelación |
| `/foro`, `/foro/[tema]` | Categorías, búsqueda, temas y respuestas |
| `/certificados` | Verificar escribiendo el código |
| `/certificados/[codigo]` | Válido o revocado, alumno, curso, fecha y descarga en PDF con código QR |
| `/ensenar` | Beneficios y solicitud de instructor |
| `/[pagina]` | Nosotros, contacto y páginas legales |

## Cuenta y compra
| Ruta | Contenido y acciones |
|---|---|
| `/ingresar`, `/registro`, `/recuperar` | Correo y Google; mensajes que no revelan si una cuenta existe |
| `/carrito` | Cursos, cupón y total |
| `/pagar` | Resumen, medio de pago y aceptación de términos |
| `/pedidos/[numero]` | Estado, comprobante, siguiente paso y solicitud de reembolso |
| `/cuenta` | Perfil, seguridad, sesiones, avisos, suscripción, exportar y eliminar |
| `/cuenta/recompensas` | Enlace, resultados, saldo y retiro |

## Aprender
| Ruta | Contenido y acciones |
|---|---|
| `/aprender` | Continuar, en curso, completados y certificados |
| `/aprender/[curso]/[leccion]` | Video o contenido, temario, recursos, notas y preguntas; completar y siguiente |
| `/aprender/[curso]/[leccion]` (cuestionario) | Preguntas, envío, nota e intentos restantes; soluciones y explicación solo al aprobar o agotar los intentos |
| `/avisos` | Últimos avisos y cuáles son nuevos |

En móvil el temario se abre como panel y el video queda fijo arriba.

## Instructor
| Ruta | Contenido y acciones |
|---|---|
| `/instructor` | Ventas del mes, alumnos nuevos, preguntas sin responder, estado de cursos |
| `/instructor` (cursos) | Lista con estado; crear, duplicar, archivar y responder invitaciones |
| `/instructor/perfil` | Presentación pública |
| `/instructor/cursos/[id]` | Pestañas: datos, temario, precio, instructores, vista previa y envío a revisión con lista de requisitos |
| `/instructor/alumnos` | Progreso por curso, sin correos; conceder un intento extra |
| `/instructor/preguntas` | Bandeja con filtros y respuesta |
| `/instructor/ganancias` | Saldos, movimientos y retiros |

Los borradores se guardan solos; los cursos publicados, con un botón. Para enviar a revisión: subtítulo, descripción, dos resultados de aprendizaje, al menos una clase visible y todas las visibles completas. La portada es opcional: sin imagen se muestra el temario.

## Administrador
| Ruta | Contenido y acciones |
|---|---|
| `/admin` | Ingresos, suscripciones activas, altas, pendientes por atender |
| `/admin/usuarios` | Buscar, rol, suspender y cerrar sesiones |
| `/admin/usuarios/[id]` | Inscribir, retirar acceso y revocar o restablecer certificados |
| `/admin/instructores` | Solicitudes, comisión y suspensión |
| `/admin/cursos` | Cola de revisión y destacados |
| `/admin/cursos/[id]` | Requisitos, clases, cambios propuestos, decisión con comentarios, historial y archivado |
| `/admin/categorias` | Árbol y orden |
| `/admin/pedidos` | Filtros, detalle, comprobantes y reembolsos |
| `/admin/suscripciones` | Planes, estados, cobros fallidos |
| `/admin/retiros` | Instructores y recompensas; aprobar, rechazar y marcar pagado |
| `/admin/cupones` | Crear, pausar y ver usos |
| `/admin/moderacion` | Reportes, reseñas, preguntas y foro |
| `/admin/contenido` | Inicio, páginas y preguntas frecuentes |
| `/admin/reportes` | Ventas por período, curso e instructor; exportar CSV |
| `/admin/ajustes` | Marca, contacto, cobro, porcentajes y plazos |
| `/admin/auditoria` | Quién, qué, cuándo, antes y después |

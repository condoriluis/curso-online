# 01 · Producto

Estado: **borrador para aprobación**. Las decisiones del dueño están al final, cada una con un valor propuesto que rige mientras no se cambie.

## Objetivo
Plataforma propia de venta y consumo de cursos online en español, con varios instructores y un panel de administración completo. Marca, textos y diseño propios.

## Roles
| Rol | Puede |
|---|---|
| Visitante | Ver catálogo, fichas, perfiles de instructor y lecciones de muestra |
| Estudiante | Suscribirse o comprar, estudiar, rendir quizzes, preguntar, reseñar, obtener certificados |
| Instructor | Crear y editar **sus** cursos, ver **sus** alumnos y ventas, responder preguntas, solicitar pagos |
| Administrador | Todo: usuarios, revisión de cursos, pedidos, comisiones, cupones, contenido, ajustes, auditoría |

Una cuenta puede ser estudiante e instructor a la vez. Un curso tiene un instructor titular y puede tener coinstructores con porcentaje de reparto.

## Requisitos funcionales

### Sitio público
- **P1** Inicio: propuesta de valor, buscador, categorías, cursos destacados, demos de proyectos, instructores, reseñas, planes, preguntas frecuentes.
- **P2** Catálogo: búsqueda, filtros (categoría, subcategoría, nivel, precio, valoración, duración), orden y paginación, todo reflejado en la URL.
- **P3** Ficha: video de muestra, qué aprenderás, requisitos, temario, enlace a la demo del proyecto, instructores, reseñas, precio y botón de compra fijo en móvil. Indica siempre si el precio es mensual o único.
- **P4** Perfil público de instructor.
- **P5** Páginas editables: nosotros, contacto, términos, privacidad, reembolsos.
- **P6** Página de planes y botón de WhatsApp configurable.
- **P7** Verificación pública de certificados por código.

### Estudiante
- **E1** Registro con correo verificado y con Google; recuperación de contraseña.
- **E2** Carrito, cupón, checkout e historial de pedidos.
- **E3** Suscripción: contratar, ver próxima renovación, cambiar medio de pago y cancelar sin contactar a soporte.
- **E4** Mis cursos, con progreso y "continuar donde quedé".
- **E5** Reproductor: temario lateral, velocidad, subtítulos, posición guardada, recursos descargables, notas personales.
- **E6** Quizzes con nota mínima e intentos configurables.
- **E7** Preguntas y respuestas por lección.
- **E8** Reseña única por curso, solo si está inscrito.
- **E9** Certificado PDF con código verificable al completar el curso.
- **E10** Descargar sus datos y eliminar su cuenta.

### Instructor
- **I1** Solicitud para ser instructor, aprobada por un administrador.
- **I2** Editor de curso: datos, módulos y lecciones (video, texto, archivo, quiz) con orden por arrastre y por teclado.
- **I3** Flujo: borrador → en revisión → publicado, o devuelto con comentarios. Un curso publicado se puede archivar sin quitar el acceso a quienes lo compraron.
- **I4** Panel: ventas, alumnos, progreso, valoraciones, preguntas pendientes.
- **I5** Saldo (pendiente, disponible, pagado) y solicitud de retiro.

### Administrador
- **A1** Resumen: ingresos, pedidos, alumnos nuevos, cursos en revisión.
- **A2** Usuarios: buscar, cambiar rol, suspender, cerrar sesiones.
- **A3** Cursos: cola de revisión, destacados, categorías.
- **A4** Pedidos: detalle, validar comprobantes manuales, reembolsar, inscribir manualmente.
- **A5** Planes, suscripciones activas, renovaciones fallidas y cancelaciones.
- **A6** Comisión global y por instructor; aprobación de retiros.
- **A7** Cupones: porcentaje o monto, vigencia, límite de usos, cursos aplicables.
- **A8** Moderación de reseñas y preguntas.
- **A9** Contenido del inicio, páginas, datos de contacto y marca.
- **A10** Registro de auditoría de toda acción sensible.

## Reglas de negocio
- El acceso se concede solo cuando el servidor confirma el pago, nunca por la redirección del navegador.
- El precio y la comisión se copian al pedido al comprar; cambios posteriores no lo alteran.
- Dos vías de acceso: suscripción (todo el catálogo incluido, mientras esté vigente) y compra individual (permanente). Perder la suscripción no afecta lo comprado ni borra el progreso.
- Cancelar detiene la renovación; el acceso sigue hasta el fin del período pagado. Un cobro fallido abre un plazo de gracia configurable.
- Reparto de la suscripción entre instructores: tras la comisión, según los minutos vistos por cada suscriptor en cada curso.
- Un reembolso retira el acceso y revierte la ganancia del instructor.
- La ganancia queda pendiente durante el plazo de reembolso y luego pasa a disponible.
- Completar = todas las lecciones obligatorias terminadas y todos los quizzes obligatorios aprobados.

## Comunidad (opcional, después de salir)
- **C1** Foro por categorías, con temas, respuestas, búsqueda y "me sirve".
- **C2** Leer es público; publicar exige correo verificado. Los espacios de un curso exigen acceso a ese curso.
- **C3** Reportar contenido, cerrar, fijar y ocultar temas; el autor puede editar lo suyo.

## Recompensas por recomendar (opcional, después de salir)
- **R1** Cada usuario tiene un enlace propio y ve visitas, registros, ventas y saldo.
- **R2** La recompensa es un porcentaje del primer pago del recomendado, de **un solo nivel**.
- **R3** Se atribuye al último enlace visitado dentro de 30 días, y solo a cuentas nuevas.
- **R4** Queda pendiente durante el plazo de reembolso; un reembolso la anula.
- **R5** No hay recompensa por recomendarse a uno mismo. Los casos sospechosos van a revisión manual.

## Requisitos no funcionales
| Tema | Meta |
|---|---|
| Rendimiento | LCP menor a 2,5 s e INP menor a 200 ms en móvil, en inicio, catálogo y ficha |
| Accesibilidad | WCAG 2.2 AA; compra y estudio completos solo con teclado |
| Navegadores | Dos últimas versiones de Chrome, Edge, Firefox y Safari; desde 360 px de ancho |
| Copias | Diaria de la base, 30 días de retención, restauración probada antes de salir |
| Idioma | Español; textos centralizados para poder traducir después |
| Zona horaria | Se guarda en UTC y se muestra en la zona del usuario |

## Fuera de la primera versión
App móvil nativa, clases en vivo y varios idiomas.

## Decisiones del dueño
| # | Decisión | Valor propuesto |
|---|---|---|
| 1 | Moneda y medio de cobro | **Decidida:** Bolivia, en bolivianos (BOB). QR o transferencia con comprobante; pasarela local cuando haya contrato |
| 2 | Modelo de venta | Suscripción y compra individual |
| 3 | Comisión de la plataforma | 30 %, ajustable por instructor |
| 4 | Plazo de reembolso | 7 días, si vio menos del 20 % del curso; prevalece la ley aplicable |
| 5 | Recompensa por recomendar | 20 % del primer pago |
| 6 | Retiro mínimo | 350 BOB, revisión manual |
| 7 | Plazo de gracia por cobro fallido | 3 días |
| 8 | Video | Almacenamiento propio y privado; Cloudflare Stream como opción al crecer |
| 9 | Nombre, logo y dominio | **Decididos** nombre y logo: Lucho dev. Dominio pendiente |
| 10 | Migración de datos | Ninguna |

Los valores 3 a 7 se cambian desde el panel, sin tocar código.

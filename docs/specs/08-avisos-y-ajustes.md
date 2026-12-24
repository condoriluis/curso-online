# 08 · Avisos y ajustes

## Avisos
| Evento | Destinatario | Correo | En la web |
|---|---|---|---|
| Verificar correo, recuperar contraseña | Usuario | Sí | No |
| Acceso desde un dispositivo nuevo | Usuario | Sí | Sí |
| Pago confirmado, rechazado o reembolsado | Usuario | Sí | Sí |
| Suscripción por renovar (3 días antes), cobro fallido, vencida | Usuario | Sí | Sí |
| Certificado emitido | Usuario | Sí | Sí |
| Respuesta a su pregunta o tema | Usuario | Opcional | Sí |
| Curso aprobado o devuelto | Instructor | Sí | Sí |
| Nueva pregunta | Instructor | Opcional | Sí |
| Nueva venta | Instructor | Opcional | Sí |
| Cuenta de retiros cambiada | Instructor | Sí | Sí |
| Retiro pagado o rechazado | Solicitante | Sí | Sí |
| Curso, comprobante, solicitud, retiro o reporte por revisar | Admin | Resumen diario | Sí |

Los avisos de seguridad y de dinero no se pueden desactivar. El correo comercial exige consentimiento aparte y permite darse de baja con un clic.

## Ajustes del panel
- **Marca:** nombre, logo, icono, color y descripción para buscadores.
- **Contacto:** correo, WhatsApp, dirección y redes.
- **Cobro:** moneda, medios activos y datos para transferencia o QR.
- **Reglas:** comisión, plazo de reembolso, recompensa, retiro mínimo y plazo de gracia.
- **Límites:** tamaño y duración de video, dispositivos simultáneos.
- **Módulos:** activar o desactivar suscripción, compra individual, foro y recompensas.

Cambiar un porcentaje afecta solo a ventas futuras. Todo cambio queda en auditoría.

## Variables de entorno
Conexión a la base, secreto de sesión, credenciales de Google, correo, almacenamiento, video y pasarela. Se documentan en `.env.example` sin valores reales y la aplicación no arranca si falta una obligatoria.

## Datos de ejemplo
Un comando carga un administrador, tres instructores, categorías, ocho cursos ficticios y pedidos en distintos estados. Se niega a ejecutarse en producción.

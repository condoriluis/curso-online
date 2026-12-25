# 06 · Permisos y estados

Lo no permitido aquí se rechaza. La comprobación ocurre en el servidor; ocultar un botón no cuenta.

## Permisos
| Acción | Visitante | Usuario | Instructor | Admin |
|---|---|---|---|---|
| Ver catálogo, fichas y muestras | Sí | Sí | Sí | Sí |
| Ver lección de pago | No | Con acceso | Sus cursos o con acceso | Sí |
| Comprar o suscribirse | No | Sí | Sí | Sí |
| Reseñar | No | Con acceso | Con acceso, nunca su curso | No |
| Preguntar en una lección | No | Con acceso | Sus cursos o con acceso | Sí |
| Publicar en el foro | No | Correo verificado | Sí | Sí |
| Crear y editar cursos | No | No | Solo suyos | Sí |
| Publicar un curso | No | No | Lo envía a revisión | Sí |
| Cambiar reparto entre instructores | No | No | Titular, con aceptación del otro | Sí |
| Ver alumnos | No | No | De sus cursos, sin correo | Sí |
| Ver ventas | No | No | Las suyas | Todas |
| Pedir retiro | No | Recompensas | Sí | No |
| Aprobar retiros y reembolsos | No | No | No | Sí |
| Usuarios, planes, cupones, ajustes | No | No | No | Sí |
| Ver auditoría | No | No | No | Sí |

Un coinstructor edita contenido, pero no precio, reparto ni archivado. Un administrador no puede quitarse el rol si es el último.

## Acceso a una lección
Se concede si se cumple alguna condición:
1. Es muestra y el curso está publicado.
2. El usuario tiene una compra, inscripción gratuita o manual vigente.
3. Tiene suscripción con acceso y el curso está incluido.
4. Es instructor del curso o administrador.

## Estados
| Entidad | Transiciones |
|---|---|
| Curso | borrador → en revisión → publicado o devuelto; en revisión → borrador si se retira; devuelto → en revisión; publicado → archivado → publicado |
| Pedido | pendiente → pagado, vencido o cancelado; pagado → reembolsado |
| Pago manual | esperando comprobante → en revisión → aprobado o rechazado; rechazado → en revisión |
| Suscripción | activa → en gracia → activa o terminada; activa → cancelada → terminada en su fecha; pagar otro período la reactiva |
| Retiro | solicitado → en pago → pagado; solicitado o en pago → rechazado; solicitado → cancelado por quien lo pidió |
| Reporte | abierto → descartado o contenido oculto |
| Solicitud de instructor | enviada → aprobada o rechazada |
| Recompensa | pendiente → disponible o anulada |

Cualquier otra transición es un error y no cambia nada.

## Ganancias
- **Comisión:** la propia del titular del curso o, si no tiene, la general. Se copia al pedido; cambiarla no altera pedidos anteriores.
- **Venta de un curso:** lo pagado menos la comisión se divide según el porcentaje de cada instructor. Queda disponible al terminar el plazo de reembolso.
- **Suscripción:** lo pagado se divide entre los meses del período. Al terminar cada mes se reparte entre los cursos estudiados con la suscripción, según el tiempo de cada uno. Los cursos comprados no cuentan.
- **Tiempo de estudio:** minutos vistos en los videos; en lecturas, archivos y cuestionarios, la duración indicada al completarlos, con un máximo de 30 minutos.
- **Mes sin estudio:** su monto pasa al mes siguiente. Si nunca estudia, queda en la plataforma.
- **Reembolso:** revierte todo lo asentado por esa compra y detiene los repartos siguientes.
- **Retiro:** uno abierto por persona, desde el mínimo configurado. El monto queda reservado y se descuenta al marcarlo pagado. Empezar el pago exige que el saldo alcance e impide cancelar. Desde ahí se registra aunque un reembolso lo deje negativo: el dinero ya salió.
- **Cuenta bancaria:** cambiarla avisa por correo; si es reciente, se advierte a quien paga.
- **Ajuste:** solo administración, con motivo visible para la persona. No se borra: se corrige con otro.

## Moderación
- Cada persona reporta un contenido una vez, y solo si puede verlo y no es suyo.
- Lo que oculta administración solo lo vuelve a mostrar administración, y una reseña oculta no se puede borrar para escribir otra.
- Ocultar no borra. Una reseña oculta deja de contar en la valoración del curso.

## Casos límite
- **Cambios en un curso publicado:** textos y lecciones nuevas salen al guardar; precio y título vuelven a revisión sin retirar el curso.
- **Curso publicado siempre completo:** se rechaza el cambio que lo deje sin un requisito. Las clases nuevas nacen ocultas.
- **En revisión no se edita:** hay que retirarlo primero.
- **Coinstructor:** entra solo si acepta. Su porcentaje sale del titular y vuelve a él si se va; la suma es siempre 100.
- **Duplicar:** copia textos, temario y cuestionarios, no los archivos.
- **Cargar desde archivos:** crea un borrador de una cuenta instructora, con las mismas validaciones del editor. No reemplaza un curso existente ni salta la revisión.
- **Lección nueva tras completar:** el certificado emitido sigue válido.
- **Comprar un curso ya adquirido:** se bloquea antes de pagar. Si está suscrito, se informa y se permite.
- **Pago de un pedido vencido:** se acepta el comprobante hasta 7 días después, si su cupón sigue libre. Más tarde lo resuelve administración.
- **Monto o moneda distintos:** no se concede acceso; pasa a revisión manual.
- **Cupón agotado durante el checkout:** se recalcula y se pide confirmar el nuevo total.
- **Reembolso de un curso:** se hace por compra, no por pedido entero. El acceso pasa a depender de la suscripción y el avance se conserva. No se puede pedir si ya se emitió el certificado.
- **Certificado tras un reembolso:** deja de valer si la persona pierde el acceso al curso. En una suscripción, solo los emitidos desde el inicio del período devuelto. Administración puede restaurarlo.
- **Reembolso de una suscripción:** solo el período más reciente; el acceso termina al momento.
- **Renovar antes de vencer:** el período nuevo empieza donde termina el actual.
- **Comprobante repetido:** el mismo archivo o número de operación en otro pedido se señala a quien revisa. El número es obligatorio y se compara sin espacios ni guiones.
- **Comprobante en revisión:** el pedido no vence ni se cancela mientras tanto.
- **Reembolso con saldo ya retirado:** el saldo queda negativo y se compensa con ventas futuras.
- **Titular suspendido:** sus cursos salen del catálogo y no admiten alumnos nuevos; los actuales conservan el acceso.
- **Eliminar la cuenta:** no se puede con cursos sin archivar, ganancias por cobrar, un comprobante o un reembolso en revisión, ni siendo administrador.
- **Quiz sin intentos:** el instructor puede conceder uno adicional.
- **Envíos simultáneos:** nunca superan el límite de intentos ni emiten dos certificados.
- **Avance:** cuenta las clases obligatorias visibles; si no hay ninguna obligatoria, cuentan todas. Un cuestionario solo se completa al aprobarlo.
- **Dispositivos:** ingresar en uno de más cierra la sesión más antigua. Se ven y se cierran en Mi cuenta, Seguridad.
- **Acceso retirado:** corta clases, videos, archivos y subtítulos al momento; conserva el avance. La persona no puede volver a inscribirse sola.
- **Certificado:** conserva el nombre y el título del día en que se emitió. Si lo pendiente deja de exigirse, el alumno lo solicita.

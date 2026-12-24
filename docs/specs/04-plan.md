# 04 · Plan de construcción

Cada fase termina con pruebas en verde y algo utilizable.

| Fase | Entrega | Se acepta cuando |
|---|---|---|
| 0. Base | Proyecto, sistema de diseño, base de datos, CI, datos de ejemplo | Compila y arranca con un comando documentado |
| 1. Cuentas | Registro, acceso, roles, 2FA de administrador | Las pruebas demuestran que ningún rol entra donde no debe |
| 2. Catálogo | Inicio, catálogo, ficha, perfil de instructor | Se busca y filtra; el SEO es correcto |
| 3. Autoría | Editor, subida de video, revisión y publicación | Un instructor publica un curso tras la aprobación |
| 4. Aprendizaje | Reproductor, progreso, quizzes, preguntas, certificados | Un alumno completa el curso y su certificado se verifica |
| 5. Ventas | Suscripción, carrito, cupones, pagos, reembolsos | Un webhook repetido no duplica inscripción ni ganancia |
| 6. Ganancias y admin | Comisiones, retiros, moderación, contenido, auditoría | El saldo cuadra con los asientos |
| 7. Comunidad y recompensas | Foro, reportes, enlaces de recomendación | Un reembolso anula la recompensa |
| 8. Salida | Revisión de seguridad, rendimiento, accesibilidad, copias, despliegue | Restauración de copia probada |

## Estado
| Fase | Estado |
|---|---|
| 0. Base | Hecha |
| 1. Cuentas | Hecha. Falta probar Google con credenciales reales, y exportar o eliminar la cuenta |
| 2. Catálogo | Hecha. Precios en bolivianos |
| 3. Autoría | Hecha. Video en almacenamiento propio; falta la conversión a varias calidades |
| 4. Aprendizaje | Hecha. Inscripción gratuita o manual; el límite de dispositivos y la marca de agua van en la fase 8 |
| 5. Ventas | Hecha con QR y transferencia. Falta el adaptador de una pasarela, que exige contrato de comercio, y la factura electrónica |
| 6. Ganancias y admin | Hecha. Los retiros se transfieren desde el banco y se registran en el panel |
| 7 y 8 | Pendientes |

Las fases 0 a 4 no dependen de la pasarela de pago.

## Pruebas de extremo a extremo obligatorias
1. Registro → compra → acceso → progreso → certificado.
2. Instructor crea → administrador devuelve → corrige → publica.
3. Un instructor intenta editar un curso ajeno → rechazado.
4. Un no inscrito pide un video de pago → rechazado.
5. Suscripción → acceso → cancelación → acceso hasta fin de período → bloqueo, con progreso conservado.
6. Reembolso → acceso retirado y ganancia revertida.
7. Recomendación → pago → recompensa pendiente → disponible.
8. Compra por transferencia → comprobante → aprobación → acceso.

## Terminado significa
- Cumple su requisito y los permisos de [06-permisos-y-estados](06-permisos-y-estados.md).
- Tiene pruebas de la regla y del acceso denegado.
- Muestra bien cargando, vacío, error y sin permiso, en móvil y escritorio, en claro y oscuro.
- Las acciones sensibles quedan en auditoría.

## Riesgos
| Riesgo | Respuesta |
|---|---|
| La pasarela del país no admite cobro recurrente | Pago manual por período, con aviso antes de vencer |
| Costo del video | Límite de tamaño y duración por instructor; consumo visible en el panel |
| Cuentas compartidas | Límite de dispositivos simultáneos y cierre de sesiones |
| Fraude en recompensas | Saldo retenido y revisión manual |
| Piratería | URLs firmadas y marca de agua con el correo del alumno |

## Código previo (opcional)
- [ ] Si se comparte el código local existente, revisar qué funciones o datos conviene aprovechar.

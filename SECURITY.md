# Seguridad

## Avisar de un problema
No abras un issue público. En GitHub, entra en **Security → Report a vulnerability** y describe cómo reproducirlo. Prueba solo con cuentas tuyas.

## Qué se protege y cómo
| Amenaza | Medida | Prueba |
|---|---|---|
| Entrar como otra persona | Contraseña con hash, límite de intentos, dos pasos obligatorio para administrar | `e2e/accounts.spec.ts` |
| Ver o cambiar lo ajeno | Permiso comprobado en el servidor en cada operación | `tests/policy.test.ts` y las pruebas de cada servicio |
| Ver clases sin pagar | Cada archivo se entrega tras comprobar el acceso | `e2e/learning.spec.ts` |
| Pagar menos o cobrar dos veces | Precio calculado en el servidor, transacciones y restricciones en la base | `tests/sales.test.ts`, `tests/earnings.test.ts` |
| Negar una acción | Registro de auditoría de toda acción sensible | Pruebas de cada servicio |
| Inyectar código | Consultas parametrizadas, texto sin HTML, política de contenido estricta | `e2e/earnings.spec.ts` |
| Subir archivos dañinos | Tipo reconocido por el contenido, tamaño limitado, imágenes vueltas a codificar | `tests/files.test.ts` |
| Robar cuentas bancarias | Cifradas; la persona recibe un aviso si cambian | `tests/earnings.test.ts` |
| Perder datos | Copia diaria y restauración probada en cada cambio | Trabajo `despliegue` de GitHub |

Riesgo aceptado: quien tiene acceso a un video puede grabarlo o guardarlo.

## Si ocurre un incidente
1. **Contener:** suspende la cuenta afectada en Administrar, Usuarios. Si es grave, detén el sitio con `docker compose stop app`.
2. **Investigar:** revisa Administrar, Auditoría y `docker compose logs app`. Guarda una copia antes de cambiar nada.
3. **Corregir:** cambia las claves expuestas. Cambiar `AUTH_SECRET` cierra todas las sesiones y obliga a reescribir las cuentas bancarias y a configurar de nuevo los dos pasos.
4. **Avisar** a las personas afectadas y anotar qué pasó, la causa y qué lo evitará.

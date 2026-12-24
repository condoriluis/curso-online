# Operación

## Publicar en un servidor
Necesitas un servidor Linux con Docker, 2 GB de memoria, espacio para los videos y un dominio que apunte a él.

1. Copia `.env.example` como `.env` y completa:

| Variable | Valor |
|---|---|
| `DOMINIO` | `cursos.tudominio.com`, sin `https://` |
| `DB_PASSWORD` | Solo letras y números, larga |
| `AUTH_SECRET` | Resultado de `openssl rand -base64 32`. Guárdalo aparte: sin él no se leen las cuentas bancarias |
| `SMTP_URL`, `MAIL_FROM` | Las de tu servicio de correo |

2. Arranca. Las migraciones se aplican solas y el certificado HTTPS se obtiene solo:

```bash
docker compose up -d --build
```

3. Regístrate en el sitio, confirma tu correo y hazte administrador:

```bash
docker compose exec app npm run admin -- tu@correo.com
```

4. En el panel: completa **Cobros**, **Contenido** y las páginas legales. No cargues los datos de ejemplo.

Si pones otro proxy o una CDN delante, ajusta `CLIENT_IP_HEADER` en `compose.yml`; si no, todos los visitantes compartirían el mismo límite de intentos.

## Tareas
El servicio `tareas` corre cada hora y no necesita cron: vence pedidos, envía avisos, reparte suscripciones, limpia y, una vez al día, hace la copia.

## Copias
Se guarda una copia diaria de la base durante 30 días y todos los archivos subidos. **Están en el mismo servidor: llévalas a otro lugar**, al menos cada semana:

```bash
docker compose cp tareas:/datos/respaldos ./respaldos
```

Se puede perder como máximo un día de datos. Para restaurar en un servidor nuevo, con el mismo `AUTH_SECRET`:

```bash
docker compose up -d db
```

```bash
docker compose run --rm -v ./respaldos:/datos/respaldos app scripts/restaurar.sh base-AAAA-MM-DD.dump
```

```bash
docker compose up -d --build
```

La restauración se niega a escribir en una base con datos.

## Vigilar
- `https://tu-dominio/api/salud` responde 200 si el sitio y la base funcionan. Conéctalo a un servicio de monitoreo que te avise.
- Los errores están en `docker compose logs app tareas`.
- Revisa el espacio en disco cada mes: los videos son lo que más crece.

## Actualizar y volver atrás
Haz una copia, trae los cambios y vuelve a arrancar con `docker compose up -d --build`. Para volver atrás, usa el commit anterior y el mismo comando: las migraciones son compatibles con la versión previa.

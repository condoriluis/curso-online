#!/bin/sh
# Copia diaria de la base y de los archivos nuevos. Uso: DATABASE_URL, STORAGE_DIR y BACKUP_DIR definidos.
set -eu
: "${DATABASE_URL:?}" "${STORAGE_DIR:?}" "${BACKUP_DIR:?}"
umask 077
mkdir -p "$BACKUP_DIR/archivos"
base="$BACKUP_DIR/base-$(date +%F).dump"
if [ "${1:-}" = "--si-falta" ] && [ -e "$base" ]; then exit 0; fi

pg_dump --format=custom --no-owner --file="$base.tmp" "$DATABASE_URL"
mv "$base.tmp" "$base"

# Cada archivo tiene un nombre único y no cambia: basta copiar los que faltan.
for f in "$STORAGE_DIR"/*; do
  n=${f##*/}
  case "$n" in *.part | '*') continue ;; esac
  [ -e "$BACKUP_DIR/archivos/$n" ] && continue
  cp -p "$f" "$BACKUP_DIR/archivos/.copiando"
  mv "$BACKUP_DIR/archivos/.copiando" "$BACKUP_DIR/archivos/$n"
done

find "$BACKUP_DIR" -maxdepth 1 -name 'base-*.dump' -mtime +"${BACKUP_DAYS:-30}" -delete
echo "Copia lista: $base"

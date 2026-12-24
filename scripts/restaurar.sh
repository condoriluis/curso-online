#!/bin/sh
# Restaura una copia en una base VACÍA. Uso: scripts/restaurar.sh base-AAAA-MM-DD.dump
set -eu
: "${DATABASE_URL:?}" "${STORAGE_DIR:?}" "${BACKUP_DIR:?}"
base="$BACKUP_DIR/${1:?Indica el archivo, por ejemplo base-2027-01-31.dump}"
[ -r "$base" ] || { echo "No existe $base" >&2; exit 1; }
tablas=$(psql "$DATABASE_URL" -Atc "SELECT count(*) FROM pg_tables WHERE schemaname = 'public'")
[ "$tablas" = 0 ] || { echo "La base de destino ya tiene $tablas tablas. Usa una vacía: no se sobrescribe nada." >&2; exit 1; }

pg_restore --no-owner --exit-on-error --single-transaction --dbname="$DATABASE_URL" "$base"
mkdir -p "$STORAGE_DIR"
for f in "$BACKUP_DIR/archivos"/*; do
  n=${f##*/}
  [ "$n" = '*' ] && continue
  [ -e "$STORAGE_DIR/$n" ] || cp -p "$f" "$STORAGE_DIR/$n"
done
echo "Restauración lista."

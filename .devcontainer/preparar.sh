#!/usr/bin/env bash
# Instala, carga los datos de ejemplo y compila. Corre una vez, al crear el Codespace.
set -euo pipefail
if [ ! -f .env ]; then
  url=http://localhost:3000
  [ -n "${CODESPACE_NAME:-}" ] && url="https://$CODESPACE_NAME-3000.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:-app.github.dev}"
  cat > .env <<EOF
DATABASE_URL="${PRUEBA_DATABASE_URL:-postgresql://curso:curso@db:5432/curso}"
APP_URL="$url"
AUTH_SECRET="$(openssl rand -hex 32)"
MAIL_DIR=".mail"
EOF
fi
npm ci
npm run setup
npm run build

# La misma imagen sirve el sitio, aplica las migraciones y ejecuta las tareas periódicas.
FROM node:22-trixie-slim
RUN apt-get update && apt-get install -y --no-install-recommends postgresql-client openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci
COPY . .
RUN npm run build && mkdir -p /datos/archivos /datos/respaldos && chown -R node:node /datos .next
ENV NODE_ENV=production STORAGE_DIR=/datos/archivos BACKUP_DIR=/datos/respaldos
USER node
EXPOSE 3000
CMD ["sh", "-c", "npx prisma migrate deploy && exec npx next start"]

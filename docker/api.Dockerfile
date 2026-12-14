# syntax=docker/dockerfile:1
# =============================================================================
# API NestJS + Prisma (build multietapa desde la raíz del monorepo)
# =============================================================================

# -----------------------------------------------------------------------------
# Etapa 1: dependencias y compilación
# -----------------------------------------------------------------------------
FROM node:22-slim AS builder

WORKDIR /app

# OpenSSL y CA son necesarios para que Prisma detecte la versión de libssl y
# para las conexiones TLS (Neon). Argon2 usa binarios precompilados glibc.
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Manifiestos del workspace raíz + API. Se copian antes del código para
# aprovechar la caché de capas de npm.
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/api/prisma ./apps/api/prisma

RUN npm ci --no-audit --no-fund

# Código fuente de la API
COPY apps/api ./apps/api

# Genera el cliente Prisma para Linux y compila NestJS.
RUN npx prisma generate --schema apps/api/prisma/schema.prisma \
    && npm run build --workspace @autos-app/api

# -----------------------------------------------------------------------------
# Etapa 2: runtime mínimo
# -----------------------------------------------------------------------------
FROM node:22-slim AS runner

ENV NODE_ENV=production \
    PORT=3000

# Requerido por Prisma Client (libssl) y por las conexiones TLS a PostgreSQL.
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Solo lo necesario para ejecutar la API.
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/api/prisma ./apps/api/prisma

# Carpeta de imágenes locales (se sobreescribe con un volumen en compose).
RUN mkdir -p /app/apps/api/uploads \
    && chown -R node:node /app/apps/api/uploads /app/apps/api

WORKDIR /app/apps/api

USER node

EXPOSE 3000

# Endpoint real de salud: GET /api/health (sin dependencia de la base de datos).
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:3000/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/main.js"]

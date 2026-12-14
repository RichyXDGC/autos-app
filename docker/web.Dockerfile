# syntax=docker/dockerfile:1
# =============================================================================
# Frontend React + Vite servido por Nginx (build multietapa)
# =============================================================================

# -----------------------------------------------------------------------------
# Etapa 1: compilación de la SPA
# -----------------------------------------------------------------------------
FROM node:22-slim AS builder

WORKDIR /app

# La API se consume por rutas relativas (`/api`), de modo que Nginx haga de
# proxy inverso hacia el contenedor de la API. Puede sobreescribirse en build.
ARG VITE_API_URL=/api
ENV VITE_API_URL=$VITE_API_URL

COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/package.json

RUN npm ci --no-audit --no-fund

COPY apps/web ./apps/web

RUN npm run build --workspace @autos-app/web

# -----------------------------------------------------------------------------
# Etapa 2: Nginx con plantilla envsubst
# -----------------------------------------------------------------------------
FROM nginx:1.27-alpine AS runner

# El entrypoint oficial de Nginx procesa /etc/nginx/templates/*.template con
# envsubst y escribe el resultado en /etc/nginx/conf.d/.
COPY docker/nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=builder /app/apps/web/dist /usr/share/nginx/html

ENV API_UPSTREAM=api:3000

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -qO- http://127.0.0.1/ >/dev/null 2>&1 || exit 1

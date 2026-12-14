# AutoMarket — Plataforma de comercialización y gestión de vehículos

Aplicación web para la compra, venta y administración de vehículos. Es un
**monorepo** con frontend React (Vite) y backend NestJS, conectados por una API
REST sobre PostgreSQL.

> **Estado:** funcional y desplegable. Incluye autenticación con JWT + refresh
> rotativo en cookie HttpOnly, CAPTCHA visual propio, bloqueo temporal tras
> intentos fallidos, recuperación de contraseña con Brevo, CRUD de vehículos con
> borrado lógico e imágenes, panel administrativo con estadísticas y reportes
> PDF, Swagger/Scalar, Docker Compose y manifiestos Kubernetes.

## Tecnologías

| Capa | Tecnología |
|---|---|
| Frontend | React 19, Vite 8, React Router 7, Tailwind CSS 4, Recharts, Lucide React |
| Backend | NestJS 11, TypeScript 5.9, Node.js 22 |
| Base de datos | PostgreSQL + Prisma ORM 6 |
| Seguridad | JWT access + refresh opaco rotativo, Argon2, Helmet, throttling, CAPTCHA SVG/HMAC propio |
| Reportes | PDFKit en memoria (sin Chromium) |
| Documentación API | Swagger UI + Scalar |
| Monorepo | npm workspaces |
| Contenedores | Docker multietapa, Nginx, Docker Compose |
| Orquestación | Kubernetes (Docker Desktop / Minikube) |
| Despliegue gratuito | Render (API) + Vercel (web) |

## Estructura del proyecto

```text
autos-app/
├── apps/
│   ├── web/                     # Frontend React (Vite)
│   │   ├── public/images/vehicles/   # 27 fotos del catálogo semilla
│   │   ├── src/
│   │   │   ├── components/      # Navbar, AutoCard, panel admin, CAPTCHA
│   │   │   ├── context/         # Auth y favoritos
│   │   │   ├── lib/             # Cliente de API y utilidades
│   │   │   └── pages/           # Catálogo, detalle, cuenta, admin...
│   │   ├── vercel.json          # SPA + proxy /api hacia Render
│   │   └── vite.config.js
│   └── api/                     # Backend NestJS
│       ├── prisma/              # Esquema y migraciones
│       ├── src/
│       │   ├── common/          # Guards, RBAC, decoradores, DTOs, seguridad
│       │   ├── modules/         # audit, auth, health, leads, mail, media,
│       │   │                    # reports, stats, users, vehicles
│       │   ├── prisma/
│       │   ├── app.module.ts
│       │   └── main.ts
│       └── nest-cli.json
├── docker/                      # Dockerfiles y plantilla de Nginx
├── k8s/                         # Namespace, ConfigMap, Secret de ejemplo, Deployments
├── scripts/                     # Prisma, seeds, smoke tests, Secret de K8s
├── docs/                        # Documentación técnica
├── docker-compose.yml
├── render.yaml                  # Blueprint del API en Render
├── .env.example
├── .dockerignore
└── README.md
```

## Requisitos previos

- **Node.js 22.12 o superior**
- **npm 10 o superior**
- **PostgreSQL 16 o superior** (o una base Neon)
- Docker Desktop (opcional, para contenedores y Kubernetes)
- Git

## Instalación

```bash
git clone <URL_DEL_REPOSITORIO>
cd autos-app
npm install
```

`npm install` instala los dos workspaces (`apps/web` y `apps/api`) y genera un
único `package-lock.json` en la raíz.

## Variables de entorno

El backend y el frontend usan archivos separados para que ninguna variable del
servidor termine en el bundle del navegador.

### Backend (raíz)

```powershell
Copy-Item .env.example .env
```

| Variable | Uso | Valor por defecto |
|---|---|---|
| `NODE_ENV` | Entorno del API | `development` |
| `PORT` | Puerto del API | `3000` |
| `CORS_ORIGIN` | Orígenes permitidos (coma) | `http://localhost:5173` |
| `DATABASE_URL` | PostgreSQL pooled (aplicación) | — |
| `DATABASE_URL_UNPOOLED` | Conexión directa (migraciones) | — |
| `JWT_ACCESS_SECRET` | Firma de access tokens (>= 64 caracteres) | — |
| `JWT_ACCESS_EXPIRES_IN` | Vigencia del access token | `15m` |
| `REFRESH_TOKEN_TTL_DAYS` | Vigencia del refresh token | `7` |
| `AUTH_MAX_LOGIN_ATTEMPTS` | Intentos antes del bloqueo | `3` |
| `AUTH_LOCK_MINUTES` | Duración del bloqueo | `15` |
| `COOKIE_SAME_SITE` / `COOKIE_SECURE` | Política de la cookie de refresh | `lax` / `false` |
| `CAPTCHA_SECRET` | Firma del CAPTCHA (si falta usa el JWT) | — |
| `FRONTEND_URL` | Enlace de recuperación | `http://localhost:5173` |
| `PASSWORD_RESET_TOKEN_TTL_MINUTES` | Vigencia del enlace | `30` |
| `BREVO_API_KEY`, `BREVO_FROM_*` | Envío de correos | vacío = no envía |
| `CLOUDINARY_*` | Imágenes en la nube | vacío = almacenamiento local |
| `LOCAL_UPLOAD_DIR` | Carpeta alternativa de uploads | `apps/api/uploads` |

### Frontend (`apps/web`)

```powershell
Copy-Item apps/web/.env.example apps/web/.env
```

| Variable | Uso | Valor por defecto |
|---|---|---|
| `VITE_API_URL` | Base de la API | `/api` (proxy de Vite/Nginx/Vercel) |

Ambos `.env` están ignorados por Git. **Nunca** subir credenciales reales.

## Base de datos y Prisma

La base puede estar en Neon o en un PostgreSQL local. `DATABASE_URL` es la
conexión pooled para la aplicación y `DATABASE_URL_UNPOOLED` la directa para
migraciones. Los comandos usan `scripts/prisma.mjs`, que carga `.env` y luego
`.env.local` (con prioridad).

```bash
npm run prisma:validate
npm run prisma:generate
npm run prisma:migrate
npm run prisma:studio
```

El esquema contiene los 20 modelos de dominio (usuarios y seguridad, catálogo,
leads, cotizaciones, órdenes, financiamiento y configuración). Detalle en
[`docs/database-design.md`](docs/database-design.md).

## Ejecución en desarrollo

```bash
npm run dev
```

- Frontend: <http://localhost:5173>
- API: <http://localhost:3000/api>
- Swagger UI: <http://localhost:3000/api/docs>
- Scalar: <http://localhost:3000/api/reference>
- Salud: <http://localhost:3000/api/health> y `/api/health/db`

Por separado:

```bash
npm run dev:web    # solo Vite
npm run dev:api    # solo NestJS en modo watch
```

El proxy de Vite redirige `/api` a `http://localhost:3000`, así que el frontend
siempre trabaja con rutas relativas.

## Funcionalidades implementadas

### Autenticación y seguridad

- Registro, login y logout con access token JWT y refresh token opaco rotativo
  almacenado como hash en base de datos.
- Cookie `HttpOnly` `SameSite=lax` (configurable), `Secure` en producción.
- CAPTCHA visual propio (SVG firmado con HMAC) obligatorio en registro, login y
  recuperación; se recarga al fallar un envío.
- Bloqueo de cuenta durante 15 minutos tras 3 intentos fallidos, con registro de
  IP real (compatible con proxies) en `login_attempts`.
- Recuperación de contraseña por correo con Brevo; sin clave se audita
  `emailDelivery=NOT_SENT` y la respuesta sigue siendo genérica.
- RBAC con roles `Administrador`, `Vendedor` y `Cliente`.
- Helmet, throttling, validación estricta de DTOs y auditoría de accesos.

### Catálogo y gestión

- Catálogo público con filtros, detalle del vehículo, favoritos y contacto.
- CRUD administrativo de vehículos, marcas y modelos con borrado lógico.
- Subida de imágenes a Cloudinary o a almacenamiento local
  (`/api/uploads/vehicles/...`), con límite de 5 MB.
- 27 vehículos de demostración con fotografías estáticas incluidas en
  `apps/web/public/images/vehicles` (se sirven como assets del frontend).

### Panel administrativo

- Dashboard con KPIs y gráficos (Recharts) desde `GET /api/stats/summary`.
- Reportes PDF en memoria con visor embebido o descarga:
  - `GET /api/reports/vehicles/pdf`
  - `GET /api/reports/audit/pdf` (solo Administrador)
- Auditoría de accesos y operaciones de seguridad (solo Administrador).
- Gestión de usuarios y sesiones.

### Documentación de la API

- Swagger UI en `/api/docs`, JSON en `/api/docs-json` y Scalar en
  `/api/reference`, organizados por etiquetas (Auth, Catálogo, Vehículos,
  Marcas, Modelos, Usuarios, Estadísticas, Reportes, Auditoría, Salud).

## Docker

La API se construye en `docker/api.Dockerfile` (Node 22 slim, Prisma y
healthcheck real) y el frontend en `docker/web.Dockerfile` (build de Vite +
Nginx con proxy inverso).

```powershell
docker compose build
docker compose up -d
```

| Servicio | Imagen | URL |
|---|---|---|
| `api` | `autos-api:local` | <http://localhost:3000/api> |
| `web` | `autos-web:local` | <http://localhost:8080> |

```powershell
docker compose ps
docker compose logs -f api
docker compose down        # o down -v para borrar el volumen de uploads
```

Detalle y diagnóstico en [`docker/README.md`](docker/README.md).

## Kubernetes

Manifiestos en `k8s/`: namespace `autos-app`, ConfigMap, Secret de ejemplo (sin
valores reales), 2 réplicas del API y 2 de la web, probes HTTP, Service
ClusterIP interno y NodePort en <http://localhost:30080>.

```powershell
docker compose build
pwsh -File scripts/k8s-create-secret.ps1   # lee .env y aplica el Secret
kubectl apply -k k8s
kubectl get pods,svc -n autos-app
kubectl delete pod -l app=autos-api -n autos-app   # demuestra self-healing
```

Guía completa (escalado, balanceo, logs y limpieza) en
[`k8s/README.md`](k8s/README.md).

## Despliegue gratuito: Render + Vercel

### API en Render

`render.yaml` define el servicio `autos-api` con:

- **Build command:**
  `npm ci --include=dev && npx prisma generate --schema apps/api/prisma/schema.prisma && npm run build:api`
- **Start command:** `node apps/api/dist/main.js`
- **Health check:** `/api/health`
- **Raíz del repositorio:** `.` (la raíz del monorepo)

Pasos:

1. Render → **New → Blueprint** → conectar el repositorio.
2. Completar en el panel las variables marcadas `sync: false`
   (`DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `JWT_ACCESS_SECRET`,
   `CAPTCHA_SECRET`, `FRONTEND_URL`, Brevo y Cloudinary si se usan).
3. Ajustar `CORS_ORIGIN` al dominio real de Vercel.
4. Ejecutar las migraciones una vez desde local apuntando a la base de
   producción: `npm run prisma:migrate` (con `DATABASE_URL_UNPOOLED`).

> El plan gratuito suspende el servicio tras un periodo de inactividad: la
> primera petición puede tardar ~50 s (cold start). El disco es efímero, por eso
> se recomienda Cloudinary para las imágenes subidas desde el panel.

### Web en Vercel

- **Root Directory:** `apps/web`
- **Framework preset:** Vite
- **Build command:** `npm run build` · **Output Directory:** `dist`
- **Variable:** `VITE_API_URL=/api` (se conserva la ruta relativa)

`apps/web/vercel.json` hace dos cosas:

1. Redirige `/api/:path*` a `https://autos-api.onrender.com/api/:path*`. Si el
   servicio de Render tiene otro nombre, se actualiza esa única línea.
2. Aplica el fallback de SPA (`/(.*)` → `/index.html`) para React Router.

Este proxy mantiene **el mismo origen** para navegador y API: la cookie de
refresh (`SameSite=lax`) funciona en escritorio y en Safari/iOS, y no hace falta
`COOKIE_SAME_SITE=none`. Si en su lugar se configura
`VITE_API_URL=https://autos-api.onrender.com/api`, la API queda en otro dominio
y debe usarse `COOKIE_SAME_SITE=none` (Safari puede bloquear la cookie de
terceros).

Las 27 fotos del seed no dependen del API: son archivos de
`apps/web/public/images/vehicles` y Vercel los sirve como assets estáticos.

## Scripts disponibles

| Script | Descripción |
|---|---|
| `npm run dev` | Frontend y backend en paralelo |
| `npm run build` | Compila frontend y backend |
| `npm run build:web` / `build:api` | Build individual |
| `npm run lint` | ESLint del frontend |
| `npm run start:api` | Ejecuta el backend compilado |
| `npm run preview:web` | Previsualiza el build del frontend |
| `npm run prisma:generate` | Genera el cliente Prisma |
| `npm run prisma:validate` | Valida `schema.prisma` |
| `npm run prisma:migrate` | Migraciones de desarrollo |
| `npm run prisma:studio` | Interfaz visual de la base |
| `node scripts/seed-vehicles.mjs` | Carga el catálogo de demostración |
| `node scripts/auth-smoke-test.mjs` | Smoke test de autenticación |
| `node scripts/vehicles-smoke-test.mjs` | Smoke test integral del catálogo |

## Documentación

- [`docs/architecture.md`](docs/architecture.md): arquitectura y mapa de módulos.
- [`docs/authentication.md`](docs/authentication.md): autenticación, CAPTCHA y bloqueo.
- [`docs/vehicle-management.md`](docs/vehicle-management.md): CRUD e imágenes.
- [`docs/admin-panel.md`](docs/admin-panel.md): dashboard, reportes y auditoría.
- [`docs/database-design.md`](docs/database-design.md): modelo de datos.
- [`docs/roadmap.md`](docs/roadmap.md): etapas de desarrollo.
- [`docker/README.md`](docker/README.md) y [`k8s/README.md`](k8s/README.md): infraestructura.

## Nota sobre respaldos

La copia ubicada en `H:\REACT PROYECTO\autos-app` se conserva intacta como
respaldo. Todo el desarrollo se realiza en
`C:\Users\Richy\Desktop\REACT PROYECTO\autos-app`.

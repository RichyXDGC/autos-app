# AutoMarket — Plataforma de comercialización y gestión de vehículos

Aplicación web para la compra, venta y administración de vehículos. El proyecto está organizado como un **monorepo** con un frontend React y un backend NestJS que se comunicarán mediante una API REST y PostgreSQL.

> **Estado:** preparación de arquitectura. El frontend existente se conserva y funciona con datos locales. El backend está inicializado con módulos vacíos, configuración de Prisma y un endpoint de salud. Las funcionalidades de negocio (autenticación, CRUD, reportes, gráficos) se implementarán en las siguientes etapas.

## Tecnologías

| Capa | Tecnología |
|---|---|
| Frontend | React 19, Vite 8, React Router 7, Tailwind CSS 4, Lucide React |
| Backend | NestJS 11, TypeScript 5.9, Node.js 22 |
| Base de datos | PostgreSQL + Prisma ORM 6 |
| Monorepo | npm workspaces |
| Calidad | ESLint (frontend), TypeScript estricto (backend) |

## Estructura del proyecto

```text
autos-app/
├── apps/
│   ├── web/                 # Frontend React (Vite)
│   │   ├── public/
│   │   ├── src/
│   │   │   ├── components/
│   │   │   ├── context/
│   │   │   ├── data/
│   │   │   └── pages/
│   │   ├── .env.example
│   │   ├── index.html
│   │   ├── eslint.config.js
│   │   └── vite.config.js
│   └── api/                 # Backend NestJS
│       ├── prisma/
│       │   └── schema.prisma
│       ├── src/
│       │   ├── common/
│       │   ├── modules/
│       │   │   ├── audit/
│       │   │   ├── auth/
│       │   │   ├── health/
│       │   │   ├── leads/
│       │   │   ├── reports/
│       │   │   ├── stats/
│       │   │   ├── users/
│       │   │   └── vehicles/
│       │   ├── prisma/
│       │   ├── app.module.ts
│       │   └── main.ts
│       ├── nest-cli.json
│       ├── tsconfig.json
│       └── tsconfig.build.json
├── docs/                    # Documentación técnica
├── docker/                  # Reservado para la etapa de contenedores
├── k8s/                     # Reservado para la etapa de Kubernetes
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

## Requisitos previos

- **Node.js 22.12 o superior** (probado con 22.14.0)
- **npm 10 o superior**
- **PostgreSQL 16 o superior** para las etapas que usen la base de datos
- Git

## Instalación

```bash
git clone <URL_DEL_REPOSITORIO>
cd autos-app
npm install
```

`npm install` instala las dependencias de los dos workspaces (`apps/web` y `apps/api`) y genera un único `package-lock.json` en la raíz.

## Variables de entorno

El backend y el frontend tienen archivos separados para evitar que variables del servidor contaminen el bundle del navegador.

### Backend (raíz)

1. Copiar el archivo de ejemplo:

   ```bash
   cp .env.example .env
   ```

   En PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

2. Ajustar `DATABASE_URL` con las credenciales locales de PostgreSQL. El valor incluido en `.env.example` es un **placeholder**, no una credencial real.

| Variable | Uso | Valor por defecto |
|---|---|---|
| `NODE_ENV` | Entorno de ejecución del API | `development` |
| `PORT` | Puerto del API | `3000` |
| `CORS_ORIGIN` | Orígenes permitidos (separados por coma) | `http://localhost:5173` |
| `DATABASE_URL` | Conexión PostgreSQL para Prisma | — |

### Frontend (`apps/web`)

```powershell
Copy-Item apps/web/.env.example apps/web/.env
```

| Variable | Uso | Valor por defecto |
|---|---|---|
| `VITE_API_URL` | Base de la API para el frontend | `/api` (proxy de Vite) |

Ambos archivos `.env` están ignorados por Git. **Nunca** subir credenciales reales.

## Base de datos y Prisma

Con PostgreSQL en ejecución y `DATABASE_URL` configurada:

```bash
# Validar el esquema
npm run prisma:validate

# Generar el cliente de Prisma
npm run prisma:generate

# Crear/aplicar migraciones en desarrollo
npm run prisma:migrate

# Abrir Prisma Studio
npm run prisma:studio
```

El esquema actual solo contiene la tabla de infraestructura `SystemSetting`. Los modelos de dominio se agregarán en la siguiente etapa.

## Ejecución

### Ambos servicios a la vez

```bash
npm run dev
```

- Frontend: <http://localhost:5173>
- API: <http://localhost:3000/api>
- Salud del API: <http://localhost:3000/api/health>

### Por separado

```bash
npm run dev:web    # solo Vite
npm run dev:api    # solo NestJS en modo watch
```

El frontend usa un proxy de Vite: las peticiones a `/api` se redirigen a `http://localhost:3000`.

> En la primera ejecución, NestJS compila TypeScript y puede tardar. Esperar hasta ver el mensaje `Nest application successfully started` antes de probar `http://localhost:3000/api/health`.

## Scripts disponibles

| Script | Descripción |
|---|---|
| `npm run dev` | Ejecuta frontend y backend en paralelo |
| `npm run dev:web` | Frontend en modo desarrollo |
| `npm run dev:api` | Backend en modo desarrollo |
| `npm run build` | Compila frontend y backend |
| `npm run build:web` | Build de producción del frontend |
| `npm run build:api` | Build de producción del backend |
| `npm run lint` | ESLint del frontend |
| `npm run preview:web` | Previsualiza el build del frontend |
| `npm run start:api` | Ejecuta el backend compilado |
| `npm run prisma:generate` | Genera el cliente Prisma |
| `npm run prisma:validate` | Valida `schema.prisma` |
| `npm run prisma:migrate` | Migraciones de desarrollo |
| `npm run prisma:studio` | Interfaz visual de la base |

## Estado actual

### Implementado

- Monorepo con workspaces y scripts raíz.
- Frontend React existente conservado (inicio, catálogo, detalle, favoritos, contacto, nosotros).
- Correcciones de la auditoría: tokens Tailwind, `index.html`, hero, duplicados de `AutoCard` y errores de ESLint.
- Backend NestJS arrancable con prefijo `/api`, CORS y configuración por entorno.
- Módulos base creados (vacíos) para auth, usuarios, vehículos, leads, reportes, estadísticas y auditoría.
- Prisma configurado para PostgreSQL y cliente generado.
- Endpoints `GET /api/health` y `GET /api/health/db`.

### Pendiente (siguientes etapas)

- Modelo de datos definitivo y migraciones.
- CRUD de vehículos con borrado lógico.
- Autenticación, roles, permisos, CAPTCHA, bloqueo y recuperación.
- Registro de accesos y auditoría.
- Conexión del frontend con la API.
- Reportes PDF, gráficos, carrito, comparador y simulador.
- Docker, Kubernetes, CI/CD y despliegue.

## Documentación

- [`docs/architecture.md`](docs/architecture.md): decisiones de arquitectura y mapa de módulos.
- [`docs/roadmap.md`](docs/roadmap.md): etapas de desarrollo.
- [`docker/README.md`](docker/README.md) y [`k8s/README.md`](k8s/README.md): preparación para infraestructura.

## Nota sobre respaldos

La copia ubicada en `H:\REACT PROYECTO\autos-app` se conserva intacta como respaldo. Todo el desarrollo se realiza en `C:\Users\Richy\Desktop\REACT PROYECTO\autos-app`.

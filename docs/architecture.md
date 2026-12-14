# Arquitectura de AutoMarket

## 1. Objetivo

Construir una aplicación web de comercialización y gestión de vehículos que permita:

- Publicar y administrar un catálogo de vehículos.
- Buscar, filtrar, comparar y guardar favoritos.
- Recibir solicitudes de contacto y cotización.
- Gestionar usuarios con roles y permisos.
- Auditar accesos y operaciones sensibles.
- Generar reportes PDF y estadísticas.
- Desplegarse con Docker y Kubernetes.

## 2. Estilo arquitectónico

Monorepo con dos aplicaciones desacopladas:

```text
┌────────────────────┐        HTTPS/JSON        ┌────────────────────┐
│  apps/web          │  ──────────────────────▶ │  apps/api          │
│  React + Vite      │  ◀────────────────────── │  NestJS            │
│  SPA responsive    │                          │  REST + Swagger    │
└────────────────────┘                          └─────────┬──────────┘
                                                          │ Prisma
                                                          ▼
                                                ┌────────────────────┐
                                                │  PostgreSQL        │
                                                └────────────────────┘
```

- **Frontend:** consume la API mediante un cliente HTTP y un proxy `/api` en desarrollo. Sus variables `VITE_*` se configuran en `apps/web/.env`.
- **Backend:** expone una API REST versionable bajo `/api`, documentada con Swagger/Scalar.
- **Base de datos:** PostgreSQL, accedida exclusivamente por el backend mediante Prisma.
- **Autenticación prevista:** JWT de acceso + refresh token en cookie `httpOnly`.

### Documentación OpenAPI

El backend genera el documento OpenAPI con `@nestjs/swagger` y lo publica en:

- **Swagger UI:** `http://localhost:3000/api/docs`
- **Scalar API Reference:** `http://localhost:3000/api/reference`
- **JSON OpenAPI:** `http://localhost:3000/api/docs-json`

Título `AutoMarket API`, versión `1.0` y esquema Bearer JWT (`persistAuthorization`
activo). Los controladores y DTOs principales llevan `@ApiTags`,
`@ApiOperation`, `@ApiBearerAuth` y `@ApiProperty`/`@ApiPropertyOptional`. Las
rutas de documentación se montan fuera del middleware Helmet/CSP para permitir
la ejecución de sus propios scripts.

## 3. Decisiones registradas (ADR)

### ADR-001 — npm workspaces en lugar de un tool de monorepo adicional

**Decisión:** usar los workspaces nativos de npm.

**Motivo:** una sola instalación, un solo lockfile y scripts raíz sin agregar Nx/Turborepo, que no aportan valor en un proyecto de este tamaño.

### ADR-002 — NestJS 11 + TypeScript 5.9 + CommonJS

**Decisión:** fijar NestJS 11 en lugar de NestJS 12.

**Motivo:** NestJS 12 genera proyectos ESM y TypeScript 6 por defecto. Prisma 6 (rama estable elegida) funciona de forma directa con CommonJS, y NestJS 11 sigue siendo una versión vigente y soportada. Esto reduce el riesgo de incompatibilidades en la etapa de autenticación y CRUD. La migración a NestJS 12 podrá evaluarse cuando Prisma 7/8 y el ecosistema ESM estén consolidados.

### ADR-003 — Prisma 6.19.3 en lugar de Prisma 7/8

**Decisión:** usar la última versión estable de Prisma 6.

**Motivo:** Prisma 8 se encuentra en release candidate y Prisma 7 introdujo cambios de configuración y de generación de cliente. Prisma 6 cubre todos los requisitos del proyecto (PostgreSQL, migraciones, borrado lógico, seed) con documentación estable.

### ADR-004 — JavaScript/JSX en el frontend

**Decisión:** conservar JavaScript y JSX, tal como solicita el proyecto.

**Motivo:** evitar una reescritura innecesaria del frontend existente. La seguridad de tipos se concentra en el backend (TypeScript estricto) y las validaciones compartidas se harán con esquemas en la etapa de formularios.

### ADR-005 — Variables de entorno separadas por aplicación

**Decisión:** el backend usa `.env` en la raíz (Prisma y NestJS); el frontend usa `apps/web/.env` para las variables `VITE_*`.

**Motivo:** Vite carga el `.env` de su propio proyecto e inyecta `NODE_ENV` en el bundle. Al centralizar todo en la raíz, un `NODE_ENV=development` del backend hacía que el build de producción incluyera React en modo desarrollo (bundle de ~506 kB en lugar de ~285 kB). Separar los archivos evita esa contaminación y mantiene secretos del servidor fuera del bundle. En producción las variables se inyectan por el entorno del contenedor.

## 4. Mapa de módulos del backend

| Módulo | Responsabilidad | Estado |
|---|---|---|
| `prisma` | Cliente Prisma global y ciclo de vida | Implementado (infraestructura) |
| `health` | Estado del servicio y de la base | Implementado |
| `auth` | Registro, login, CAPTCHA, bloqueo, recuperación | Reservado |
| `users` | Usuarios, roles, permisos, borrado lógico | Reservado |
| `vehicles` | Catálogo, filtros, imágenes, borrado lógico | Reservado |
| `leads` | Contacto y cotizaciones | Reservado |
| `reports` | Reportes PDF | Reservado |
| `stats` | Agregados para gráficos | Reservado |
| `audit` | Registro de accesos y eventos | Reservado |

Infraestructura transversal prevista en `src/common`:

- Guards de autenticación y roles.
- Interceptor de auditoría (usuario, IP, evento, navegador, fecha/hora).
- Filtro global de excepciones.
- Decoradores y DTOs compartidos.

## 5. Estrategia de datos

- **Motor:** PostgreSQL.
- **ORM:** Prisma.
- **Borrado lógico:** campo `deletedAt` en entidades de negocio, con filtro global para excluir registros eliminados y endpoints de restauración para administradores.
- **Migraciones:** `prisma migrate dev` en desarrollo y `prisma migrate deploy` en despliegue.
- **Seed:** roles, permisos, usuario administrador y catálogo de demostración.

El esquema actual solo define `SystemSetting` como tabla de infraestructura. Los modelos definitivos se diseñarán en la etapa 2 para no consolidar decisiones prematuras.

## 6. Seguridad prevista

- Hash de contraseñas con **Argon2id**.
- CAPTCHA **visual propio** (SVG generado en el backend, token HMAC-SHA256 con nonce de un solo uso) validado siempre, también en desarrollo.
- Bloqueo temporal tras tres intentos fallidos, por usuario e IP.
- Recuperación de contraseña con token de un solo uso y caducidad.
- Registro de accesos con usuario, IP, evento, navegador y fecha/hora.
- Roles `ADMIN`, `VENDEDOR` y `CLIENTE` con permisos por endpoint.
- Validación de entrada con DTOs y `ValidationPipe`.
- Rate limiting, Helmet y CORS restringido.

## 7. Infraestructura futura

- `docker/`: Dockerfiles multi-stage y `docker-compose.yml`.
- `k8s/`: Deployments, Services, Ingress, ConfigMaps, Secrets y probes.
- CI/CD: GitHub Actions para lint, build, tests y despliegue.
- Despliegue gratuito previsto: frontend en Vercel/Netlify, API en Render/Fly.io y PostgreSQL en Neon/Supabase.

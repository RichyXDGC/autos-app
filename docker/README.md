# Docker: API + Web

Stack de dos contenedores para ejecutar `autos-app` en local. La API se
construye desde la raíz del monorepo con Node 22 (Debian slim, no Alpine) y el
frontend se sirve con Nginx haciendo de proxy inverso hacia la API.

## Requisitos

- Docker Desktop o Docker Engine con Compose v2.
- Archivo `.env` en la raíz (copia de `.env.example`) con `DATABASE_URL`,
  `JWT_ACCESS_SECRET`, etc. **Nunca** se copia dentro de la imagen: `.dockerignore`
  excluye `.env` y `.env.*`.

```powershell
Copy-Item .env.example .env   # completar los valores reales
```

## Construir y levantar

```powershell
docker compose build
docker compose up -d
```

Servicios:

| Servicio | Imagen | URL |
| -------- | ------ | --- |
| `api` | `autos-api:local` | http://localhost:3000/api |
| `web` | `autos-web:local` | http://localhost:8080 |

Comprobaciones rápidas:

```powershell
Invoke-WebRequest http://localhost:8080 -UseBasicParsing
Invoke-WebRequest http://localhost:8080/api/docs -UseBasicParsing
Invoke-RestMethod   http://localhost:8080/api/auth/captcha
```

## Logs e inspección

```powershell
docker compose ps
docker compose logs -f
docker compose logs -f api
docker compose logs -f web
docker compose exec api sh
docker compose exec web sh
docker compose top
```

## Detener y limpiar

```powershell
docker compose down          # detiene y elimina contenedores y red
docker compose down -v       # además elimina el volumen de uploads
docker compose down --rmi local
```

## Notas

- `API_UPSTREAM` (por defecto `api:3000`) define el destino del proxy de Nginx.
  La plantilla `docker/nginx/default.conf.template` se procesa con `envsubst`.
- El frontend se compila con `VITE_API_URL=/api`; por eso los JSON, descargas
  PDF e imágenes funcionan a través del mismo origen `http://localhost:8080`.
- La carpeta `apps/api/uploads` vive en el volumen `api-uploads`.
- `NODE_ENV` proviene de `.env`; con `NODE_ENV=development` las cookies no son
  `Secure`, ideal para probar en `http://localhost:8080`.
- Healthchecks: la API usa `GET /api/health`; Nginx usa `GET /`.

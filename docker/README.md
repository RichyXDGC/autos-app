# Docker (reservado)

Esta carpeta queda preparada para la etapa de contenedores. **Todavía no contiene una implementación** para no adelantar decisiones de despliegue antes de cerrar la configuración del backend y la base de datos.

Contenido previsto:

- `api.Dockerfile`: build multi-stage de NestJS (instalación, compilación y runtime mínimo).
- `web.Dockerfile`: build de Vite y servidor estático (Nginx).
- `docker-compose.yml`: API, frontend y PostgreSQL con volúmenes y healthchecks.
- `.dockerignore`.

Requisito para implementarlo: Docker Desktop o Docker Engine disponible en el entorno.

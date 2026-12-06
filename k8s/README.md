# Kubernetes (reservado)

Esta carpeta queda preparada para la etapa de orquestación. **Todavía no contiene manifiestos** porque primero deben existir las imágenes Docker y las variables definitivas.

Contenido previsto:

- `namespace.yaml`
- `configmap.yaml` y `secret.example.yaml`
- `api-deployment.yaml` y `api-service.yaml`
- `web-deployment.yaml` y `web-service.yaml`
- `postgres-statefulset.yaml` (solo para entorno local/demostración)
- `ingress.yaml`
- `hpa.yaml`
- `kustomization.yaml`

La demostración se realizará con `kind` o `minikube` para mantener el costo en cero.

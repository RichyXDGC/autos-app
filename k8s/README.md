# Kubernetes: demostración de alta disponibilidad

Manifiestos para desplegar `autos-app` en Docker Desktop Kubernetes o Minikube.
La API corre con 2 réplicas detrás de un `Service` ClusterIP y el frontend con
2 réplicas expuestas por `NodePort` en `http://localhost:30080`.

## 1. Requisitos

- Docker Desktop con **Kubernetes habilitado** (Settings → Kubernetes → Enable)
  o Minikube.
- `kubectl` apuntando al clúster local:

```powershell
kubectl config current-context
kubectl get nodes
```

- Imágenes locales `autos-api:local` y `autos-web:local`.
- Archivo `.env` en la raíz con las credenciales reales (nunca se sube a Git).

## 2. Construir las imágenes

```powershell
docker compose build
```

Con Docker Desktop Kubernetes, el clúster comparte el almacén de imágenes local.
Si usas Minikube:

```powershell
minikube image load autos-api:local
minikube image load autos-web:local
```

## 3. Crear el Secret desde `.env`

El script lee el `.env`, construye el Secret en memoria y lo aplica por stdin.
No imprime ni escribe valores secretos:

```powershell
pwsh -File scripts/k8s-create-secret.ps1
# Alternativa con Windows PowerShell:
powershell -ExecutionPolicy Bypass -File scripts/k8s-create-secret.ps1
```

Verificación sin mostrar valores:

```powershell
kubectl get secret autos-secret -n autos-app
kubectl describe secret autos-secret -n autos-app
```

> `k8s/02-secret.example.yaml` es solo documentación. No se aplica desde
> `kustomization.yaml` para evitar credenciales de ejemplo.

## 4. Validar y aplicar los manifiestos

Validación local (sin crear recursos):

```powershell
kubectl apply --dry-run=client --validate=false -f k8s/00-namespace.yaml
kubectl apply --dry-run=client --validate=false -f k8s/01-configmap.yaml
kubectl apply --dry-run=client --validate=false -f k8s/03-api-deployment.yaml
kubectl apply --dry-run=client --validate=false -f k8s/04-web-deployment.yaml
kubectl kustomize k8s
```

Despliegue:

```powershell
kubectl apply -k k8s
kubectl rollout status deployment/autos-api -n autos-app --timeout=180s
kubectl rollout status deployment/autos-web -n autos-app --timeout=120s
```

> El namespace y el ConfigMap deben existir antes que los Deployments. El
> Secret debe crearse antes de aplicar `03-api-deployment.yaml`.

## 5. Verificar pods y servicios

```powershell
kubectl get pods -n autos-app -o wide
kubectl get deployments -n autos-app
kubectl get svc -n autos-app
kubectl get endpoints autos-api -n autos-app
```

Resultado esperado:

- 2 pods `autos-api-*` en `Running` y `READY 1/1`.
- 2 pods `autos-web-*` en `Running` y `READY 1/1`.
- `autos-api` ClusterIP en el puerto 3000.
- `autos-web` NodePort en el puerto 30080.

Pruebas HTTP:

```powershell
Invoke-WebRequest http://localhost:30080 -UseBasicParsing
Invoke-WebRequest http://localhost:30080/api/docs -UseBasicParsing
Invoke-RestMethod   http://localhost:30080/api/auth/captcha
```

## 6. Balanceo entre réplicas

```powershell
kubectl logs -l app=autos-web -n autos-app --tail=20
1..6 | ForEach-Object { (Invoke-WebRequest http://localhost:30080 -UseBasicParsing).StatusCode }
```

Los logs de los pods de la API muestran las peticiones repartidas por el
`Service`:

```powershell
kubectl logs -l app=autos-api -n autos-app --tail=50
```

## 7. Self-healing (borrar un pod)

```powershell
kubectl get pods -n autos-app -w
# En otra terminal:
kubectl delete pod -l app=autos-api -n autos-app
```

Kubernetes recrea el pod automáticamente hasta mantener 2 réplicas. Repite con
`app=autos-web` para la web.

## 8. Escalado manual

```powershell
kubectl scale deployment autos-api -n autos-app --replicas=3
kubectl get pods -n autos-app -l app=autos-api -w
kubectl scale deployment autos-api -n autos-app --replicas=2
```

También funciona con el frontend:

```powershell
kubectl scale deployment autos-web -n autos-app --replicas=3
```

## 9. Logs y diagnóstico

```powershell
kubectl describe pod -l app=autos-api -n autos-app
kubectl logs -l app=autos-api -n autos-app --tail=100
kubectl logs -l app=autos-web -n autos-app --tail=100
kubectl get events -n autos-app --sort-by=.lastTimestamp
```

## 10. Limpieza

```powershell
kubectl delete -k k8s
kubectl delete secret autos-secret -n autos-app --ignore-not-found
kubectl delete namespace autos-app --ignore-not-found
```

## Notas

- Con `NODE_ENV=production` la cookie de refresh se marca `Secure`. En
  `http://localhost:30080` los navegadores basados en Chromium la aceptan por
  tratarse de un contexto local de confianza.
- Las imágenes subidas con almacenamiento local viven en un `emptyDir` por pod:
  con 2 réplicas no se comparten. Para producción usa Cloudinary (basta con
  definir sus credenciales en el Secret) o un volumen RWX.
- `ConfigMap` fija `CORS_ORIGIN=http://localhost:30080` para el acceso por
  NodePort.

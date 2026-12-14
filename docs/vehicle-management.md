# Gestión de vehículos (Tarea 07)

Módulo completo de catálogo: marcas, modelos, vehículos, imágenes en Cloudinary
o en almacenamiento local, permisos por rol, auditoría y consumo desde el
frontend público y administrativo.

## 1. Alcance implementado

- CRUD de **marcas** con eliminación lógica y restauración.
- CRUD de **modelos** filtrados por marca, validando que la marca exista y esté activa.
- Registro, consulta, edición, búsqueda, filtros, orden, eliminación lógica y
  restauración de **vehículos**.
- **Imágenes** por vehículo: subida, galería, imagen principal y eliminación.
  Los binarios viven en Cloudinary o en `apps/api/uploads/vehicles`; PostgreSQL
  solo guarda `url` y, cuando aplica, `publicId`.
- **Catálogo público** conectado a la API real (`/api/catalog/...`).
- Panel administrativo en `/admin/vehiculos` y `/admin/marcas`.
- Auditoría de todas las operaciones de escritura.

No se implementaron cotizaciones, pedidos, leads ni financiamiento; siguen fuera
del alcance de esta tarea.

## 2. Roles y permisos

| Acción | Administrador | Vendedor | Cliente |
| --- | --- | --- | --- |
| Catálogo público y detalle disponible | Sí | Sí | Sí |
| Listar/consultar vehículos internos | Sí | Sí | No |
| Registrar/editar vehículos | Sí | Sí (`vehicles:manage`) | No |
| Eliminar/restaurar vehículos | Sí | No | No |
| Crear/editar/eliminar marcas y modelos | Sí | No | No |
| Gestionar imágenes | Sí | Sí | No |

El backend vuelve a comprobar todo con `JwtAuthGuard`, `RolesGuard` y
`PermissionsGuard`; el frontend solo oculta rutas y acciones.

## 3. Endpoints

Prefijo global: `/api`.

### Catálogo público (sin autenticación)

| Método | Ruta | Descripción |
| --- | --- | --- |
| GET | `/catalog/vehicles` | Lista paginada de vehículos `AVAILABLE` con filtros y orden |
| GET | `/catalog/vehicles/:identifier` | Detalle por `id` o `slug`; incrementa `viewCount` |
| GET | `/catalog/brands` | Marcas activas con sus modelos activos |
| GET | `/catalog/brands/:identifier` | Detalle de marca por `id` o `slug` |
| GET | `/catalog/models?brandId=` | Modelos activos, opcionalmente por marca |
| GET | `/catalog/filters` | Marcas disponibles, rango de precios y de años |

Filtros de `/catalog/vehicles`: `page`, `pageSize`, `search`, `brandId`,
`modelId`, `minPrice`, `maxPrice`, `year`, `yearFrom`, `yearTo`, `bodyType`,
`fuelType`, `transmission`, `condition`, `sort`, `featured`.
Orden: `newest`, `oldest`, `price_asc`, `price_desc`, `year_desc`, `year_asc`,
`featured`.

### Administración y ventas (JWT)

| Método | Ruta | Roles |
| --- | --- | --- |
| GET | `/brands`, `/brands/:id` | Admin, Vendedor |
| POST/PATCH/DELETE | `/brands`, `/brands/:id` | Admin |
| POST | `/brands/:id/restore` | Admin |
| GET | `/vehicle-models`, `/vehicle-models/:id` | Admin, Vendedor |
| POST/PATCH/DELETE | `/vehicle-models`, `/vehicle-models/:id` | Admin |
| POST | `/vehicle-models/:id/restore` | Admin |
| GET | `/vehicles`, `/vehicles/:id` | Admin, Vendedor |
| POST/PATCH | `/vehicles`, `/vehicles/:id` | Admin, Vendedor |
| DELETE | `/vehicles/:id` (lógico) | Admin |
| POST | `/vehicles/:id/restore` | Admin |
| GET | `/vehicles/:id/images` | Admin, Vendedor |
| POST | `/vehicles/:id/images` (multipart `file`) | Admin, Vendedor |
| PATCH | `/vehicles/:id/images/:imageId` | Admin, Vendedor |
| PATCH | `/vehicles/:id/images/:imageId/primary` | Admin, Vendedor |
| DELETE | `/vehicles/:id/images/:imageId` | Admin, Vendedor |

`GET /vehicles` admite `includeDeleted=true` para ver eliminados (solo Admin y
Vendedor). La eliminación de vehículos **nunca** es física: se escribe
`deletedAt` y se conserva el historial comercial.

## 4. Validaciones

- Precio de venta > 0 y precio de compra > 0 si se informa; moneda fija `BOB`.
- Año entre 1950 y el año actual + 1; kilometraje entero no negativo y acotado.
- Marca y modelo deben existir, estar activos y no estar eliminados.
- VIN opcional: 17 caracteres alfanuméricos sin `I`, `O` ni `Q`, único.
- Puertas, asientos, cilindraje y potencia con rangos razonables.
- Duplicados de marca, modelo (por marca) y VIN devuelven `409`.
- Imágenes: JPEG/PNG/WEBP/AVIF verificados por *magic bytes*, máximo 5 MB,
  hasta 12 por vehículo; SVG rechazado por riesgo de XSS.
- DTOs con `class-validator`/`class-transformer` y mensajes en español.

## 5. Imágenes: Cloudinary o almacenamiento local

Cloudinary es **opcional**. La API decide en cada subida:

1. Si `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET`
   están definidas, sube el archivo a Cloudinary.
2. Si falta cualquiera de ellas, guarda el archivo en almacenamiento local
   (`apps/api/uploads/vehicles` por defecto) y devuelve una URL servida por la
   propia API: `/api/uploads/vehicles/<archivo>`.

Variables de entorno (ver `.env.example`):

```
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
CLOUDINARY_FOLDER=autos-app/vehicles
LOCAL_UPLOAD_DIR=
```

- `LOCAL_UPLOAD_DIR` es opcional; si está vacía se usa
  `apps/api/uploads/vehicles`. La carpeta se crea al primer uso.
- El almacenamiento local valida extensión y *magic bytes* antes de escribir,
  usa escritura exclusiva (`wx`) para no sobrescribir archivos y genera nombres
  aleatorios. El borrado comprueba que la ruta resuelta siga dentro de la
  carpeta de subidas (sin *path traversal*).
- La firma de Cloudinary se calcula con SHA-1 sobre los parámetros ordenados +
  `api_secret`.
- `VehicleImage.publicId` solo se rellena con Cloudinary; permite eliminar el
  asset remoto. El borrado remoto es *best-effort* y no rompe la operación.
- Si la imagen es local, al eliminarla se borra también el archivo físico.
- La imagen principal se garantiza única por vehículo dentro de una transacción.
- `main.ts` sirve `/api/uploads/` con Helmet y
  `Cross-Origin-Resource-Policy: cross-origin` para que el frontend pueda
  mostrar las imágenes.

### Estado real en esta entrega

No hay credenciales de Cloudinary configuradas, así que la galería
administrativa usa almacenamiento local. El flujo de Cloudinary sigue
implementado y se activará al completar las variables y reiniciar la API. No se
simulan cargas ni se guardan URLs falsas.

## 6. Cambios de base de datos

Migración nueva: `20261208043211_vehicle_purchase_price_and_image_public_id`.

```sql
ALTER TABLE "vehicle_images" ADD COLUMN "publicId" VARCHAR(255);
ALTER TABLE "vehicles" ADD COLUMN "purchasePrice" DECIMAL(12,2);
```

Justificación:

- `purchasePrice`: el esquema solo tenía `price` (venta) y la tarea exige el
  precio de compra. Es opcional (`NULL`) para no romper registros existentes.
- `publicId`: permite eliminar el asset remoto sin parsear la URL.

No se añadió un campo de stock: el inventario es por unidad (VIN único) y la
disponibilidad se modela con `VehicleStatus` (`DRAFT`, `AVAILABLE`, `RESERVED`,
`SOLD`, `ARCHIVED`).

## 7. Archivos principales

Backend:

- `apps/api/src/modules/vehicles/vehicles.module.ts`
- `apps/api/src/modules/vehicles/brands.controller.ts` / `brands.service.ts`
- `apps/api/src/modules/vehicles/vehicle-models.controller.ts` / `vehicle-models.service.ts`
- `apps/api/src/modules/vehicles/vehicles.controller.ts` / `vehicles.service.ts`
- `apps/api/src/modules/vehicles/catalog.controller.ts`
- `apps/api/src/modules/vehicles/vehicle.mapper.ts`
- `apps/api/src/modules/vehicles/dto/*.dto.ts`
- `apps/api/src/modules/media/cloudinary.service.ts`
- `apps/api/src/modules/media/local-storage.service.ts` / `media.module.ts`
- `apps/api/src/common/utils/slug.ts`, `apps/api/src/common/dto/transforms.ts`

Frontend:

- `apps/web/src/pages/Catalogo.jsx`, `apps/web/src/pages/DetalleAuto.jsx`
- `apps/web/src/pages/admin/AdminVehicles.jsx`
- `apps/web/src/pages/admin/VehicleForm.jsx`
- `apps/web/src/pages/admin/AdminVehicleImages.jsx`
- `apps/web/src/pages/admin/AdminBrands.jsx`
- `apps/web/src/components/admin/AdminLayout.jsx`
- `apps/web/src/components/RoleRoute.jsx`
- `apps/web/src/lib/vehicleOptions.js`
- `apps/web/src/lib/api.js` (soporte `FormData`)

Pruebas, carga y documentación:

- `scripts/vehicles-smoke-test.mjs`
- `scripts/seed-vehicles.mjs`
- `scripts/verify-db.mjs`
- `docs/vehicle-management.md`
- `apps/web/public/images/vehicles/CREDITS.md`

## 8. Pruebas

```bash
npm run test:vehicles
```

Requiere la API en `http://localhost:3000/api`. El script crea usuarios
`@autostest.dev`, una marca y un modelo de prueba, y elimina todo al final
(incluidos los vehículos de prueba, que no tienen historial comercial).

Casos cubiertos:

1. Creación de marca y rechazo de duplicados.
2. Permisos: Vendedor no crea marcas; Cliente no accede a la lista interna.
3. Creación de modelo, filtro por marca y marca inexistente.
4. Registro de vehículo por Vendedor con precio de compra y moneda BOB.
5. Datos inválidos: precio, kilometraje, año, VIN y modelo inexistente.
6. VIN duplicado.
7. Consulta administrativa y pública.
8. Búsqueda por texto y filtros por marca/precio.
9. Orden por precio ascendente.
10. Edición y registro en `AuditLog`.
11. Eliminación lógica y exclusión del catálogo.
12. Restauración y regreso al catálogo.
13. Imágenes: listado, archivo faltante, subida con Cloudinary o almacenamiento
    local, persistencia de la URL, servicio HTTP del archivo local y borrado
    físico.

## 9. Pendientes y notas

- **Cloudinary:** sin credenciales reales; las cargas a la nube quedan
  pendientes de configuración. El sistema no finge éxito y usa almacenamiento
  local mientras tanto.
- No se implementaron cotizaciones, pedidos, leads ni financiamiento.
- El catálogo público solo muestra vehículos `AVAILABLE` de marcas y modelos
  activos; el resto se gestiona desde el panel.
- Los precios se almacenan como `Decimal(12,2)` y se serializan como texto.

## 10. Catálogo de demostración (Tarea 08)

El catálogo público parte de 27 vehículos reales de demostración, con una
fotografía local por vehículo. No sustituye al catálogo existente: lo llena con
datos de ejemplo para que las páginas, filtros y el panel sean utilizables.

### 10.1 Datos y fotos

- 27 vehículos de 12 marcas: Toyota, Nissan, Suzuki, Hyundai, Kia, Honda,
  Mazda, Chevrolet, Ford, Volkswagen, Tesla y Mercedes-Benz.
- Cada vehículo tiene una imagen principal local en
  `apps/web/public/images/vehicles/<slug>.jpg` y su URL en `VehicleImage.url`
  es relativa al frontend: `/images/vehicles/<slug>.jpg`.
- 23 fotos proceden de Wikimedia Commons (CC BY-SA, CC BY, CC0 o dominio
  público) y 4 son las fotografías originales del catálogo (Unsplash). Autor,
  licencia y origen están en `apps/web/public/images/vehicles/CREDITS.md`.
- Los registros son de demostración: la descripción empieza por
  `Dato de demostración.` y el slug termina en `-demo`. No se inventan
  propietarios, teléfonos, ubicaciones ni VIN, y no se asocian a un usuario.
- Estado `AVAILABLE`, moneda `BOB`, `publishedAt` fijo
  (`2026-12-01T12:00:00.000Z`) para que el orden no cambie entre cargas.

### 10.2 Carga idempotente en Neon

```bash
npm run seed:vehicles
```

`scripts/seed-vehicles.mjs`:

- Lee `.env.local` / `.env` sin imprimir secretos.
- Hace *upsert* de marcas por `slug`, de modelos por `brandId_slug` y de
  vehículos por `slug`; las imágenes se actualizan por
  `vehicleId_sortOrder`.
- Verifica que cada archivo local exista antes de registrar la imagen.
- Puede ejecutarse varias veces sin duplicar: los totales se mantienen en
  `brands=12 models=27 vehicles=27 images=27`.
- Si Neon está suspendido, la primera conexión puede tardar; los scripts usan
  `connect_timeout=20`. Basta con reintentar.

### 10.3 Cómo añadir más vehículos

1. Copiar la foto en `apps/web/public/images/vehicles/` (JPG/PNG/WEBP/AVIF,
   máximo 5 MB) y anotar autor y licencia en `CREDITS.md`.
2. Añadir una entrada al arreglo `vehicles` de `scripts/seed-vehicles.mjs` con
   marca, modelo, datos técnicos y `image: '/images/vehicles/<archivo>'`.
3. Ejecutar `npm run seed:vehicles`. El nuevo vehículo aparece en el catálogo,
   el detalle y el panel sin pasos manuales.
4. Para un vehículo real, usar el panel `/admin/vehiculos`, que valida los
   mismos campos y permite subir imágenes a Cloudinary o al almacenamiento
   local.

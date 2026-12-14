# Panel administrativo: estadísticas, reportes y auditoría

Documenta los tres entregables del panel: KPIs y gráficos, reportes PDF en
memoria y la pantalla de auditoría de accesos.

## 1. Estadísticas

### Backend

- Módulo: `apps/api/src/modules/stats`.
- `StatsService` agrega datos reales con Prisma Client (sin tablas nuevas).
- `StatsController` exige JWT y los roles `Administrador` o `Vendedor`.

| Método | Ruta | Acceso | Descripción |
| ------ | ---- | ------ | ----------- |
| GET | `/api/stats/summary` | Admin, Vendedor | KPIs, distribuciones y series de accesos |

Respuesta:

- `totals`: vehículos activos, eliminados lógicos, valor del inventario activo,
  marcas activas, usuarios y accesos registrados.
- `vehiclesByBrand`: vehículos activos agrupados por marca (desc).
- `vehiclesByStatus`: vehículos activos por estado (`DRAFT`, `AVAILABLE`,
  `RESERVED`, `SOLD`, `ARCHIVED`).
- `accessEventsByType`: conteo de `login_attempts` por evento.
- `accessLast7Days`: ingresos, salidas y fallos de los últimos 7 días (UTC).

### Frontend

- `apps/web/src/pages/admin/AdminDashboard.jsx` con `recharts`.
- Tarjetas KPI responsivas y cuatro gráficos con `ResponsiveContainer`:
  barras por marca, dona por estado, barras de actividad diaria y barras
  horizontales por tipo de evento.
- Botón «Actualizar datos», estados de carga y error visibles.

## 2. Reportes PDF

### Backend

- Módulo: `apps/api/src/modules/reports`.
- `pdfkit` genera el PDF en memoria; no se usa Puppeteer/Chromium.
- Los endpoints devuelven `application/pdf` y `Content-Disposition: inline`;
  con `?download=true` cambian a `attachment`.

| Método | Ruta | Acceso | Filtros |
| ------ | ---- | ------ | ------- |
| GET | `/api/reports/vehicles/pdf` | Admin, Vendedor (`reports:read`) | `brandId`, `status`, `includeDeleted`, `download` |
| GET | `/api/reports/audit/pdf` | Admin (`audit:read`) | `event`, `from`, `to`, `limit`, `download` |

El PDF de vehículos incluye encabezado AutoMarket, fecha/hora, filtros
aplicados, resumen (cantidad y valor total) y una tabla paginada con
Marca/Modelo, Año, Estado, Precio, Kilometraje y Activo/Eliminado.

El PDF de auditoría incluye usuario/correo, evento, IP, navegador/SO y
fecha/hora de los registros recientes de `login_attempts`.

### Frontend

- `apps/web/src/pages/admin/AdminReports.jsx`.
- Selector de tipo de reporte y filtros de marca, estado y eliminados lógicos.
- «Previsualizar PDF» solicita el endpoint con `Authorization: Bearer`, crea
  un `Blob` y lo muestra en un `<iframe>`; el `blob:` URL se libera con
  `URL.revokeObjectURL` al regenerar o desmontar.
- Botones «Descargar PDF» y «Abrir en nueva pestaña».

## 3. Auditoría de accesos

- `apps/web/src/pages/admin/AdminAudit.jsx` consume el endpoint existente
  `GET /api/audit/logs` con paginación y filtros (`event`, `email`).
- Tabla en escritorio y tarjetas en móvil con usuario/correo, badge de evento
  (ingreso, salida, fallo, bloqueo, CAPTCHA fallido), IP, navegador/SO y fecha.
- Filtros, limpieza, paginación y botón de recarga.

## 4. Rutas del panel

| Ruta | Pantalla | Roles |
| ---- | -------- | ----- |
| `/admin` y `/admin/dashboard` | Resumen y gráficos | Admin, Vendedor |
| `/admin/vehiculos` | Vehículos (ruta existente) | Admin, Vendedor |
| `/admin/marcas` | Marcas y modelos (ruta existente) | Admin |
| `/admin/reportes` | Reportes PDF | Admin, Vendedor |
| `/admin/auditoria` | Logs de acceso | Admin |

Las pestañas se definen en `apps/web/src/components/admin/AdminLayout.jsx` y
las rutas protegidas en `apps/web/src/App.jsx` mediante `RoleRoute`.

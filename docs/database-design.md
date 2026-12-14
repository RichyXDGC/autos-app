# Diseño de base de datos — AutoMarket

> **Estado:** propuesta definitiva para revisión. No se han ejecutado migraciones.
> **Motor:** PostgreSQL 16+ · **ORM:** Prisma 6.19.3
> **Archivo fuente:** `apps/api/prisma/schema.prisma`

## 1. Objetivo y alcance

Este documento describe el modelo de datos relacional que soporta la plataforma de
comercialización y gestión de vehículos: catálogo, usuarios y seguridad, leads,
cotizaciones, pedidos, simulaciones de financiamiento y configuración del sistema.

El diseño cubre exclusivamente la **capa de persistencia**. No incluye migraciones,
datos semilla, credenciales ni lógica de negocio. La migración se ejecutará en la
siguiente etapa, una vez aprobado este documento.

## 2. Convenciones generales

| Tema | Decisión |
|------|----------|
| Claves primarias | `UUID` (`@db.Uuid`) generado con `@default(uuid())`. Evita colisiones y no expone volumen de datos. |
| Fechas | `timestamptz(6)` (UTC). Prisma las expone como `DateTime`. |
| Dinero | `Decimal(12,2)`. Nunca `Float`, para evitar errores de redondeo. |
| Porcentajes | `Decimal(5,2)` (ej. `12.50` = 12,5 %). |
| Moneda | `Char(3)` ISO-4217. Moneda principal **BOB** (boliviano, símbolo `Bs`), aplicada por defecto en vehículos, cotizaciones, órdenes y simulaciones. |
| Contraseñas y tokens | Solo se almacena el **hash** (`passwordHash`, `tokenHash`). Nunca texto plano. |
| Borrado lógico | `deletedAt DateTime?` en entidades de negocio. Las tablas de seguridad/auditoría usan borrado físico o campos de estado. |
| Auditoría temporal | `createdAt` / `updatedAt` en todas las entidades mutables. |
| Nombres físicos | `snake_case` en plural mediante `@@map`, manteniendo nombres `PascalCase` en Prisma. |
| Integridad referencial | `onDelete` explícito en todas las relaciones (`Restrict`, `Cascade` o `SetNull`). |

## 3. Resumen de entidades

| Dominio | Entidades |
|---------|-----------|
| Seguridad y usuarios | `User`, `Role`, `Permission`, `UserRole`, `RolePermission`, `RefreshToken`, `PasswordResetToken`, `LoginAttempt`, `AuditLog` |
| Catálogo | `Brand`, `VehicleModel`, `Vehicle`, `VehicleImage` |
| Comercialización | `Favorite`, `Lead`, `Quote`, `Order`, `OrderItem`, `FinancingSimulation` |
| Configuración | `SystemSetting` |

## 4. Diagrama entidad-relación

```mermaid
erDiagram
    USER ||--o{ USER_ROLE : tiene
    ROLE ||--o{ USER_ROLE : asigna
    ROLE ||--o{ ROLE_PERMISSION : concede
    PERMISSION ||--o{ ROLE_PERMISSION : incluido

    USER ||--o{ REFRESH_TOKEN : posee
    USER ||--o{ PASSWORD_RESET_TOKEN : solicita
    USER ||--o{ LOGIN_ATTEMPT : genera
    USER ||--o{ AUDIT_LOG : ejecuta

    BRAND ||--o{ VEHICLE_MODEL : produce
    VEHICLE_MODEL ||--o{ VEHICLE : agrupa
    VEHICLE ||--o{ VEHICLE_IMAGE : muestra

    USER ||--o{ FAVORITE : guarda
    VEHICLE ||--o{ FAVORITE : es_guardado

    USER ||--o{ LEAD : origina
    USER ||--o{ LEAD : atiende
    VEHICLE ||--o{ LEAD : interesa
    LEAD ||--o{ QUOTE : recibe
    VEHICLE ||--o{ QUOTE : cotiza
    USER ||--o{ QUOTE : crea

    QUOTE ||--o| ORDER : deriva
    USER ||--o{ ORDER : compra
    USER ||--o{ ORDER : vende
    ORDER ||--o{ ORDER_ITEM : contiene
    VEHICLE ||--o{ ORDER_ITEM : incluido

    USER ||--o{ FINANCING_SIMULATION : simula
    VEHICLE ||--o{ FINANCING_SIMULATION : financia
    USER ||--o{ VEHICLE : crea
    USER ||--o{ VEHICLE : actualiza
```

## 5. Seguridad y usuarios

### 5.1 `User`

Cuenta de acceso. Soporta clientes, vendedores y administradores mediante roles.

| Campo | Tipo | Nulo | Descripción |
|-------|------|:----:|-------------|
| `id` | UUID (PK) | no | Identificador. |
| `email` | VarChar(320) | no | **Único**. Login. |
| `passwordHash` | VarChar(255) | no | Hash Argon2/bcrypt. Nunca texto plano. |
| `firstName` | VarChar(80) | no | Nombre. |
| `lastName` | VarChar(80) | no | Apellido. |
| `phone` | VarChar(30) | sí | Teléfono de contacto. |
| `avatarUrl` | VarChar(2048) | sí | Imagen de perfil. |
| `status` | `UserStatus` | no | `ACTIVE` por defecto. |
| `emailVerifiedAt` | timestamptz | sí | Verificación de correo. |
| `passwordChangedAt` | timestamptz | sí | Invalida sesiones tras cambio. |
| `failedLoginAttempts` | Int | no | Contador de fallos (`0`). |
| `lockedUntil` | timestamptz | sí | Fin del bloqueo temporal. |
| `lastLoginAt` | timestamptz | sí | Último acceso exitoso. |
| `createdAt` / `updatedAt` | timestamptz | no | Auditoría temporal. |
| `deletedAt` | timestamptz | sí | Borrado lógico. |

**Índices:** `status`, `deletedAt`. **Regla:** se mantiene un `UNIQUE` simple sobre
`email`, incluso después del borrado lógico. El correo no se reutiliza.

### 5.2 `Role` y `Permission`

- **`Role`**: `id` (PK), `name` (único, VarChar(50)), `description`, `isSystem`,
  `isActive`, timestamps. Los roles de sistema no deben eliminarse.
- **`Permission`**: `id` (PK), `code` (único, ej. `vehicles:create`), `name`,
  `description`, `module` (agrupación), timestamps. Índice por `module`.
- **Roles iniciales previstos:** `Administrador`, `Vendedor` y `Cliente`. Se
  crearán como datos semilla en la etapa correspondiente; no se insertan en esta
  tarea.

### 5.3 `UserRole` y `RolePermission` (N:M explícitas)

Tablas intermedias con PK compuesta y `assignedAt` / `grantedAt`. Se modelan de
forma explícita para poder auditar la asignación y añadir metadatos a futuro.

- `UserRole`: PK `(userId, roleId)`, FK a `User` y `Role` con `Cascade`, índice en `roleId`.
- `RolePermission`: PK `(roleId, permissionId)`, FK a `Role` y `Permission` con `Cascade`, índice en `permissionId`.

### 5.4 `RefreshToken`

`id` (PK), `userId` (FK), `tokenHash` (único), `expiresAt`, `revokedAt`,
`createdByIp`, `revokedByIp`, `userAgent`, `createdAt`.
Índices: `(userId, revokedAt)` para sesiones activas y `expiresAt` para purga.
`onDelete: Cascade` al eliminar el usuario.

### 5.5 `PasswordResetToken`

`id` (PK), `userId` (FK), `tokenHash` (único), `expiresAt`, `usedAt`,
`createdByIp`, `userAgent`, `createdAt`. Índice `(userId, expiresAt)`.
Un token es de un solo uso (`usedAt`).

### 5.6 `LoginAttempt`

Bitácora de eventos de autenticación (éxito, fallo, bloqueo, reset, captcha).

| Campo | Tipo | Nulo | Nota |
|-------|------|:----:|------|
| `id` | UUID (PK) | no | |
| `userId` | UUID (FK) | sí | `SetNull` si se borra el usuario. |
| `emailAttempted` | VarChar(320) | sí | Permite registrar intentos con email inexistente. |
| `ipAddress` | VarChar(45) | no | Soporta IPv6. |
| `userAgent` / `browser` / `os` | VarChar | sí | Contexto del cliente. |
| `event` | `LoginEvent` | no | Tipo de evento. |
| `success` | Boolean | no | Resultado. |
| `failureReason` | VarChar(255) | sí | Motivo del fallo. |
| `captchaPassed` | Boolean | sí | Resultado del captcha. |
| `createdAt` | timestamptz | no | Momento del evento. |

Índices compuestos para detección de fuerza bruta: `(emailAttempted, createdAt)`,
`(ipAddress, createdAt)`, `(userId, createdAt)`, `(event, createdAt)`.

### 5.7 `AuditLog`

Registro **inmutable** de operaciones de negocio. No usa borrado lógico.

`id` (PK), `actorId` (FK opcional a `User`, `SetNull`), `action` (VarChar(50)),
`entityType` (VarChar(60)), `entityId` (VarChar(64), admite UUID y otros),
`before` / `after` / `metadata` (`Json`), `ipAddress`, `userAgent`, `createdAt`.
Índices: `(entityType, entityId)`, `(actorId, createdAt)`, `createdAt`.

## 6. Catálogo de vehículos

### 6.1 `Brand`

`id` (PK), `name` (único, VarChar(80)), `slug` (único), `logoUrl`, `description`,
`isActive`, timestamps, `deletedAt`. Índices `isActive` y `deletedAt`.

### 6.2 `VehicleModel`

`id` (PK), `brandId` (FK → `Brand`, `Restrict`), `name`, `slug`, `description`,
`isActive`, timestamps, `deletedAt`.
Restricciones: `@@unique([brandId, name])` y `@@unique([brandId, slug])`, de modo
que el nombre de modelo es único dentro de su marca. Índice `(brandId, isActive)`.

### 6.3 `Vehicle`

Unidad concreta en venta. Es el núcleo del catálogo y normaliza los campos que el
prototipo guardaba planos (`marca`, `modelo`, `tipo`, `combustible`).

| Campo | Tipo | Nulo | Descripción |
|-------|------|:----:|-------------|
| `id` | UUID (PK) | no | |
| `modelId` | UUID (FK) | no | → `VehicleModel` (`Restrict`). |
| `slug` | VarChar(180) | no | **Único**, URL amigable. |
| `year` | Int | no | Año del vehículo. |
| `price` | Decimal(12,2) | no | Precio de venta. |
| `currency` | Char(3) | no | `BOB` por defecto (boliviano). |
| `mileageKm` | Int | no | Kilometraje (`0` en nuevos). |
| `condition` | `VehicleCondition` | no | `NEW` / `USED`. |
| `bodyType` | `BodyType` | no | Sedán, SUV, pickup, etc. |
| `fuelType` | `FuelType` | no | Gasolina, diésel, eléctrico, híbrido… |
| `transmission` | `Transmission` | no | Manual, automática, CVT… |
| `color` | VarChar(40) | sí | Color. |
| `doors` / `seats` | Int | sí | Configuración. |
| `engineDisplacementCc` / `powerHp` | Int | sí | Ficha técnica. |
| `vin` | Char(17) | sí | **Único** cuando existe. |
| `description` | Text | sí | Descripción comercial. |
| `status` | `VehicleStatus` | no | `DRAFT` por defecto. |
| `featured` | Boolean | no | Destacado en portada. |
| `viewCount` | Int | no | Contador de visitas. |
| `publishedAt` | timestamptz | sí | Fecha de publicación. |
| `createdById` / `updatedById` | UUID (FK) | sí | → `User` (`SetNull`), trazabilidad. |
| `createdAt` / `updatedAt` | timestamptz | no | |
| `deletedAt` | timestamptz | sí | Borrado lógico. |

**Índices:** `modelId`, `(status, publishedAt)`, `(status, price)`, `(status, year)`,
`(featured, status)`, `bodyType`, `fuelType`, `deletedAt`. Cubren los filtros y el
ordenamiento del catálogo actual (precio, año, tipo, combustible).

### 6.4 `VehicleImage`

`id` (PK), `vehicleId` (FK → `Vehicle`, `Cascade`), `url` (VarChar(2048)),
`altText`, `sortOrder`, `isPrimary`, timestamps.
Restricción `@@unique([vehicleId, sortOrder])` para ordenar sin duplicados;
índice `(vehicleId, isPrimary)`. Sin borrado lógico: se elimina físicamente.

## 7. Comercialización

### 7.1 `Favorite`

N:M entre `User` y `Vehicle` con `id` (PK), `userId`, `vehicleId`, `createdAt`.
`@@unique([userId, vehicleId])` evita duplicados; `Cascade` en ambas FK. Índice en
`vehicleId` para métricas de popularidad.

### 7.2 `Lead`

Solicitud de contacto o cotización, con o sin usuario registrado.

`id` (PK), `userId` (FK opcional, `SetNull`), `vehicleId` (FK opcional, `SetNull`),
`assignedToId` (FK opcional a `User`, `SetNull`), `fullName` (VarChar(160)),
`email` (VarChar(320)), `phone`, `message` (Text), `source` (`LeadSource`),
`status` (`LeadStatus`), `ipAddress`, `userAgent`, timestamps, `deletedAt`.
Índices: `(status, createdAt)`, `(assignedToId, status)`, `vehicleId`, `email`, `deletedAt`.

> El lead puede existir sin usuario ni vehículo (formulario genérico de contacto),
> por eso ambas FK son opcionales.

### 7.3 `Quote`

Cotización formal ligada a un lead y a un vehículo.

`id` (PK), `leadId` (FK, `Restrict`), `vehicleId` (FK, `Restrict`), `createdById`
(FK opcional a `User`, `SetNull`), `status` (`QuoteStatus`), `basePrice`, `discount`,
`taxRate` (Decimal(5,2)), `taxes`, `total`, `currency` (`BOB`), `validUntil`, `notes`,
`terms`, `sentAt`, `acceptedAt`, timestamps, `deletedAt`.
Índices: `(leadId, status)`, `vehicleId`, `(status, validUntil)`, `deletedAt`.
**Regla:** se conservan tanto la **tasa** (`taxRate`) como el **importe** (`taxes`)
aplicados, para preservar el historial aunque la tasa cambie.
`total = basePrice - discount + taxes` (validar en servicio; ver §11).

### 7.4 `Order` y `OrderItem`

**`Order`** — pedido de compra.

`id` (PK), `buyerId` (FK → `User`, `Restrict`), `sellerId` (FK opcional → `User`,
`SetNull`), `quoteId` (FK opcional **único** → `Quote`, `SetNull`), `status`
(`OrderStatus`), `paymentMethod` (`PaymentMethod?`), `paymentStatus`
(`PaymentStatus`), `subtotal`, `discount`, `taxRate` (Decimal(5,2)), `taxes`, `total`,
`currency` (`BOB`), `notes`, `confirmedAt`, `paidAt`, `completedAt`, `cancelledAt`,
timestamps, `deletedAt`.
Índices: `(buyerId, status)`, `(sellerId, status)`, `(status, createdAt)`, `deletedAt`.
La orden conserva `taxRate` y `taxes` como copia histórica de la operación.

**`OrderItem`** — línea del pedido.

`id` (PK), `orderId` (FK → `Order`, `Cascade`), `vehicleId` (FK → `Vehicle`,
`Restrict`), `unitPrice`, `quantity` (default `1`), `lineTotal`, timestamps.
`@@unique([orderId, vehicleId])` evita repetir el mismo vehículo en una orden;
índice en `vehicleId`. Sin borrado lógico: se elimina con la orden.

> La relación `Quote 1—0..1 Order` se implementa con `quoteId @unique`, permitiendo
> que una cotización aceptada derive en un único pedido.

### 7.5 `FinancingSimulation`

`id` (PK), `userId` (FK opcional, `SetNull`), `vehicleId` (FK, `Restrict`),
`downPayment`, `loanAmount`, `annualInterestRate` (Decimal(5,2)), `termMonths`,
`monthlyPayment`, `totalInterest`, `totalPayment`, `currency`, timestamps, `deletedAt`.
Índices: `(vehicleId, createdAt)`, `(userId, createdAt)`, `deletedAt`.

## 8. Configuración

### 8.1 `SystemSetting`

`id` (PK), `key` (único, VarChar(100)), `value` (Text), `type` (`SettingType`),
`description`, `isPublic` (expone el valor al frontend), timestamps.
Índice en `isPublic`. Reemplaza la tabla de infraestructura previa añadiendo tipo,
descripción y visibilidad.

## 9. Cardinalidades resumidas

| Relación | Cardinalidad | Implementación |
|----------|--------------|----------------|
| `User` — `Role` | N:M | `UserRole` (PK compuesta) |
| `Role` — `Permission` | N:M | `RolePermission` (PK compuesta) |
| `User` — `RefreshToken` | 1:N | FK `userId`, `Cascade` |
| `User` — `PasswordResetToken` | 1:N | FK `userId`, `Cascade` |
| `User` — `LoginAttempt` | 1:N | FK `userId` opcional, `SetNull` |
| `User` — `AuditLog` | 1:N | FK `actorId` opcional, `SetNull` |
| `Brand` — `VehicleModel` | 1:N | FK `brandId`, `Restrict` |
| `VehicleModel` — `Vehicle` | 1:N | FK `modelId`, `Restrict` |
| `Vehicle` — `VehicleImage` | 1:N | FK `vehicleId`, `Cascade` |
| `User` — `Vehicle` (favoritos) | N:M | `Favorite` |
| `User` — `Lead` (origen) | 1:N | FK `userId` opcional |
| `User` — `Lead` (responsable) | 1:N | FK `assignedToId` opcional |
| `Vehicle` — `Lead` | 1:N | FK `vehicleId` opcional |
| `Lead` — `Quote` | 1:N | FK `leadId` |
| `Quote` — `Order` | 1:0..1 | `quoteId` único |
| `Order` — `OrderItem` | 1:N | FK `orderId`, `Cascade` |
| `Vehicle` — `OrderItem` | 1:N | FK `vehicleId`, `Restrict` |
| `User` — `Order` (comprador/vendedor) | 1:N | dos FKs nombradas |
| `User` — `FinancingSimulation` | 1:N | FK opcional |
| `Vehicle` — `FinancingSimulation` | 1:N | FK `vehicleId` |

## 10. Reglas de integridad y borrado

1. **Borrado lógico** en `User`, `Brand`, `VehicleModel`, `Vehicle`, `Lead`,
   `Quote`, `Order` y `FinancingSimulation`. Las consultas de negocio deben filtrar
   `deletedAt IS NULL`.
2. **Borrado físico** en tablas puente y de alto volumen sin valor histórico
   (`UserRole`, `RolePermission`, `Favorite`, `VehicleImage`, `OrderItem`) y en
   `RefreshToken`/`PasswordResetToken` una vez expirados.
3. **`Restrict`** en dependencias maestras (`Brand→VehicleModel`,
   `VehicleModel→Vehicle`, `Vehicle→Quote/OrderItem/FinancingSimulation`) para no
   perder historial comercial.
4. **`Cascade`** solo en datos cuya vida depende del padre (`User→tokens`,
   `Vehicle→images`, `Order→items`).
5. **`SetNull`** en referencias históricas opcionales (`audit actor`, `lead user`,
   `order seller`, `vehicle createdBy/updatedBy`) para conservar el registro aunque
   se elimine el usuario.
6. **Unicidad**: `User.email`, `Vehicle.slug`, `Vehicle.vin`, `Brand.name`,
   `Brand.slug`, `Role.name`, `Permission.code`, `SystemSetting.key`, y compuestas
   `(brandId, name)`, `(brandId, slug)`, `(userId, vehicleId)`, `(orderId, vehicleId)`,
   `(vehicleId, sortOrder)`.
7. **Coherencia monetaria**: importes `>= 0`; `total` calculado a partir de sus
   componentes; `loanAmount = price - downPayment` validado en servicio.

## 11. Normalización y justificación

- **3FN**: marca y modelo se separan de `Vehicle`; tipo de carrocería, combustible y
  transmisión se modelan como enums (dominio cerrado y estable), no como texto libre.
- **Sin redundancia**: la relación N:M usuario↔rol y rol↔permiso usan tablas
  intermedias; los favoritos no duplican datos del vehículo.
- **Historial comercial**: `Order`, `OrderItem`, `Quote` y `FinancingSimulation`
  conservan importes como copia histórica (precio pactado), lo cual es intencional
  y no viola 3FN porque representan hechos en el tiempo.
- **Enums vs. catálogo**: se eligieron enums para valores estables. Si en el futuro
  se requiere administración dinámica de tipos, se migrarán a tablas catálogo.
- **Auditoría desacoplada**: `AuditLog` guarda `before`/`after` en JSON para no
  replicar el esquema de cada entidad.

## 12. Decisiones aplicadas

| Tema | Decisión |
|------|----------|
| Email tras borrado lógico | `UNIQUE` simple; el correo no se reutiliza. |
| Moneda | **BOB** (boliviano, `Bs`) por defecto en todas las operaciones. No se crea tabla `Currency` ni conversión. |
| Impuestos | Se guardan `taxRate` (tasa) y `taxes` (importe) en `Quote` y `Order`. |
| Roles iniciales | `Administrador`, `Vendedor`, `Cliente` (semilla pendiente, no en esta tarea). |
| VIN | Opcional en la base de datos. |
| Imágenes | URL externa; sin servicio de objetos por ahora. |
| Retención de logs | `LoginAttempt`: 90 días. `AuditLog`: 1 año. Sin purga automática todavía. |

### 12.1 Política de retención (documentada, no ejecutada)

- **`LoginAttempt`**: conservar 90 días desde `createdAt`. Pasado ese plazo podrá
  purgarse por lotes en una tarea programada.
- **`AuditLog`**: conservar 1 año desde `createdAt`. Los registros de auditoría no
  se eliminan durante ese periodo.
- No se implementan jobs de purga en esta etapa.

## 13. Conexión a Neon y variables de entorno

- **Proyecto:** `calm-feather-99840500` · **Rama:** `production` · **Servicio:** `postgres`.
- **Pooled:** `DATABASE_URL` (tráfico normal de NestJS/Prisma).
- **Directa:** `DATABASE_URL_UNPOOLED` (migraciones y tareas administrativas).
- **Variables adicionales de Neon:** `NEON_BRANCH`, `NEON_BRANCH_ID`,
  `NEON_FUNCTION_HOST_SUFFIX`.
- Los valores reales viven en `.env` (ignorado por Git) y nunca se versionan.
- `ConfigModule` de NestJS carga `.env.local`, `.env`, y sus equivalentes en la
  raíz, en ese orden de prioridad.
- Los comandos Prisma usan `scripts/prisma.mjs`, que carga `.env` y luego
  `.env.local` (esta última tiene prioridad) mediante `--env-file` de Node 22.
- `.env.example` documenta únicamente los nombres y valores de ejemplo.

## 14. Validación realizada

```text
prisma format    → schema formateado
prisma validate  → "The schema ... is valid"
prisma generate  → Prisma Client v6.19.3 generado
prisma migrate dev --name init → migración 20261206135813_init aplicada
```

Verificación real contra Neon:

- Conexión pooled y directa comprobadas con `SELECT 1`.
- Base `neondb` vacía antes de migrar; sin objetos previos.
- **21 tablas** creadas (20 de dominio + `_prisma_migrations`).
- **28 claves foráneas** con `onDelete` correcto.
- **37 índices únicos** (incluidas PK y restricciones compuestas).
- PK compuestas verificadas en `user_roles` y `role_permissions`.
- `currency` con default `'BOB'` y `taxRate` `numeric(5,2)` verificados.
- Migración `20261206135813_init` registrada como finalizada.

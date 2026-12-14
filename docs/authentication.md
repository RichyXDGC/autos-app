# Autenticación, recuperación de contraseña y auditoría (Task 06)

Documentación del sistema de registro, inicio de sesión, sesiones, bloqueo,
RBAC, recuperación de contraseña por correo y auditoría de accesos implementado
sobre NestJS, Prisma y Neon PostgreSQL.

## 1. Resumen

- Registro público con validación de campos y asignación forzada del rol
  **Cliente**. Es imposible crear un Administrador desde el formulario público.
- Contraseñas con **Argon2id** (19 MiB, 2 iteraciones, 1 hilo).
- Access token **JWT** de corta duración, mantenido solo en memoria en React.
- Refresh token **opaco**, aleatorio, almacenado únicamente como hash SHA-256 y
  enviado en cookie `HttpOnly`. Incluye rotación y detección de reutilización.
- RBAC con los roles `Administrador`, `Vendedor` y `Cliente`, más permisos
  granulares (`users:read`, `vehicles:manage`, `audit:read`, etc.).
- Bloqueo temporal tras 3 intentos fallidos consecutivos (15 minutos por
  defecto), con registro en `login_attempts` y `audit_logs`.
- **Recuperación de contraseña** en dos fases: solicitud con token de alta
  entropía (solo se guarda su hash) y restablecimiento de un solo uso con
  expiración, Argon2id y revocación global de refresh tokens.
- **Brevo** preparado para el envío real de correos. Sin `BREVO_API_KEY` no se
  simula un envío exitoso: se audita `emailDelivery=NOT_SENT`.
- **Auditoría unificada** de accesos y operaciones de seguridad, con usuario,
  IP, User-Agent/navegador, tipo de evento, fecha/hora e información adicional
  no sensible. Endpoint administrativo con paginación y filtros.
- Rate limiting global y límites específicos por endpoint.
- **CAPTCHA visual propio** generado y validado en el backend: SVG con 5
  caracteres, token HMAC-SHA256 con expiración de 5 minutos y nonce de un solo
  uso. No requiere claves externas y se valida siempre, también en desarrollo.

## 2. Endpoints

Prefijo global: `/api`.

| Método | Ruta                           | Acceso                    | Descripción |
| ------ | ------------------------------ | ------------------------- | ----------- |
| GET    | `/api/auth/captcha`            | Público                   | Devuelve token firmado, imagen SVG y vigencia del CAPTCHA. |
| POST   | `/api/auth/register`           | Público                   | Crea una cuenta con rol Cliente. |
| POST   | `/api/auth/login`              | Público                   | Valida credenciales, devuelve access token y cookie de refresh. |
| POST   | `/api/auth/refresh`            | Cookie                    | Rota el refresh token y emite un nuevo access token. |
| POST   | `/api/auth/logout`             | Cookie                    | Revoca el refresh token actual y limpia la cookie. |
| GET    | `/api/auth/me`                 | Autenticado               | Devuelve el perfil y los permisos del usuario. |
| POST   | `/api/auth/forgot-password`    | Público                   | Solicita un enlace de recuperación. Respuesta siempre genérica. |
| POST   | `/api/auth/reset-password`     | Público                   | Consume el token de un solo uso y cambia la contraseña. |
| GET    | `/api/audit/logs`              | Admin + `audit:read`      | Auditoría paginada con filtros por fecha, usuario y evento. |
| GET    | `/api/users/client`            | Rol Cliente               | Verificación de acceso al área de cliente. |
| GET    | `/api/users/commercial`        | Admin/Vendedor            | Verificación de acceso comercial. |
| GET    | `/api/users/admin`             | Administrador             | Verificación de acceso administrativo. |
| GET    | `/api/users/audit`             | Permiso `audit:read`       | Verificación de permisos granulares. |
| POST   | `/api/users/:id/unlock`        | Admin + `users:manage`    | Desbloqueo administrativo auditado. |
| POST   | `/api/users/:id/revoke-sessions` | Admin + `users:manage`  | Revoca todas las sesiones del usuario y audita el cambio. |

Los endpoints de `users` siguen siendo mínimos: no implementan CRUD de usuarios;
solo verifican RBAC y cubren dos operaciones administrativas de seguridad.

### Respuesta de login/refresh

```json
{
  "user": {
    "id": "uuid",
    "email": "cliente@ejemplo.com",
    "firstName": "Cliente",
    "lastName": "de Prueba",
    "fullName": "Cliente de Prueba",
    "status": "ACTIVE",
    "roles": ["Cliente"],
    "permissions": ["vehicles:read", "orders:read"]
  },
  "accessToken": "<jwt>",
  "tokenType": "Bearer"
}
```

El refresh token **nunca** aparece en el cuerpo JSON: solo viaja en la cookie
`autos_refresh_token`. El token de recuperación tampoco aparece en ninguna
respuesta ni en logs.

## 3. Roles y permisos

Roles iniciales (sembrados de forma idempotente al arrancar el API):

| Rol             | Descripción |
| --------------- | ----------- |
| `Administrador` | Acceso completo. |
| `Vendedor`      | Operación comercial: vehículos, leads, cotizaciones, órdenes y reportes. |
| `Cliente`       | Catálogo y sus propias órdenes. |

Permisos base:

| Código | Módulo |
| ------ | ------ |
| `users:read`, `users:manage` | users |
| `vehicles:read`, `vehicles:manage` | vehicles |
| `leads:read`, `leads:manage` | leads |
| `quotes:manage` | quotes |
| `orders:read`, `orders:manage` | orders |
| `reports:read` | reports |
| `audit:read` | audit |
| `settings:manage` | settings |

Asignación:

| Permiso | Administrador | Vendedor | Cliente |
| ------- | :-----------: | :------: | :-----: |
| `users:read` / `users:manage` | ✅ | — | — |
| `vehicles:read` | ✅ | ✅ | ✅ |
| `vehicles:manage` | ✅ | ✅ | — |
| `leads:read` / `leads:manage` | ✅ | ✅ | — |
| `quotes:manage` | ✅ | ✅ | — |
| `orders:read` | ✅ | ✅ | ✅ |
| `orders:manage` | ✅ | ✅ | — |
| `reports:read` | ✅ | ✅ | — |
| `audit:read` | ✅ | — | — |
| `settings:manage` | ✅ | — | — |

`RolesGuard` y `PermissionsGuard` permiten el paso al Administrador de forma
transversal. `@Roles()` exige al menos uno de los roles indicados y
`@Permissions()` exige todos los permisos indicados.

## 4. Política de bloqueo

- Se cuentan fallos consecutivos en `users.failedLoginAttempts`.
- Al tercer fallo (`AUTH_MAX_LOGIN_ATTEMPTS`, por defecto 3) se establece
  `users.lockedUntil = now + AUTH_LOCK_MINUTES` (15 minutos por defecto).
- Mientras el bloqueo está vigente se rechaza incluso la contraseña correcta,
  evitando el bypass por fuerza bruta.
- Al expirar el bloqueo, el siguiente login reinicia `failedLoginAttempts` y
  `lockedUntil`; el desbloqueo se registra como `ACCOUNT_UNLOCKED`.
- Cada intento se registra en `login_attempts` con `event`
  (`LOGIN_FAILED`, `ACCOUNT_LOCKED`, `LOGIN_SUCCESS`, `LOGOUT`,
  `CAPTCHA_FAILED`, `PASSWORD_RESET_REQUEST`, `PASSWORD_RESET_SUCCESS`) e
  IP/User-Agent/navegador/SO.
- Los errores de login son genéricos (`Correo o contraseña incorrectos.`) y se
  ejecuta una verificación Argon2 de relleno cuando el correo no existe, para
  reducir la fuga de información por tiempos de respuesta.

## 5. Tokens y cookies

### Access token

- JWT firmado con `JWT_ACCESS_SECRET`.
- Vida por defecto: `JWT_ACCESS_EXPIRES_IN=15m`.
- Payload: `sub`, `email`, `roles`, `permissions`, `type: "access"`.
- Se guarda en memoria en React (estado del `AuthProvider`). No se usa
  `localStorage` ni `sessionStorage`.

### Refresh token

- Valor aleatorio de 48 bytes (base64url).
- En base de datos solo se guarda `sha256(token)` en
  `refresh_tokens.tokenHash`.
- Vida por defecto: `REFRESH_TOKEN_TTL_DAYS=7`.
- Rotación en cada `/auth/refresh`: el token usado se marca como revocado y se
  crea uno nuevo.
- Si se detecta la reutilización de un token ya rotado, se revocan **todas** las
  sesiones activas del usuario y se responde `401`.
- Logout revoca el token actual; el refresh posterior falla con `401`.

### Cookie

| Atributo | Desarrollo | Producción |
| -------- | ---------- | ---------- |
| Nombre | `autos_refresh_token` | `autos_refresh_token` |
| `HttpOnly` | ✅ | ✅ |
| `SameSite` | `Lax` (`COOKIE_SAME_SITE`) | `Lax` o `None` según dominio |
| `Secure` | `false` (`COOKIE_SECURE`) | `true` (siempre en producción) |
| `Path` | `/api/auth` | `/api/auth` |

Con frontend y API en dominios distintos, usar `COOKIE_SAME_SITE=none`; el
código fuerza `Secure` automáticamente en ese caso.

## 6. Recuperación de contraseña

### Fase A: solicitud

`POST /api/auth/forgot-password` recibe `email`, `captchaToken` y
`captchaText` (los dos últimos obligatorios).

1. Normaliza el correo y valida el CAPTCHA visual (token, expiración, nonce y
   código).
2. Busca al usuario sin revelar si existe.
3. Si la cuenta existe y está activa:
   - invalida los enlaces pendientes anteriores (`usedAt = now`);
   - genera un token opaco de 48 bytes con `randomBytes`;
   - guarda **solo** `sha256(token)` en `password_reset_tokens.tokenHash`;
   - fija `expiresAt = now + PASSWORD_RESET_TOKEN_TTL_MINUTES` (30 por defecto,
     entre 5 y 1440 minutos);
   - guarda IP y User-Agent de la solicitud;
   - construye el enlace público `${FRONTEND_URL}/restablecer-password?token=...`;
   - intenta enviarlo por Brevo.
4. Registra `PASSWORD_RESET_REQUEST` en `login_attempts` y
   `PASSWORD_RESET_REQUESTED` en `audit_logs`.
5. Responde **siempre**:

```json
{
  "message": "Si el correo está registrado, recibirás un enlace para restablecer tu contraseña."
}
```

La respuesta no cambia si el correo no existe, si la cuenta está inactiva o si
Brevo falla. El token nunca se devuelve en la respuesta ni se escribe en logs.

### Fase B: restablecimiento

`POST /api/auth/reset-password` recibe `token`, `password`, `confirmPassword`,
`captchaToken` y `captchaText`.

1. Hashea el token recibido y busca coincidencia exacta en
   `password_reset_tokens`.
2. Rechaza con un mensaje genérico (`400`) si el token no existe, ya fue usado,
   está expirado o el usuario no está activo.
3. Exige contraseña de 8-128 caracteres con minúscula, mayúscula y número, y
   confirmación idéntica.
4. En una transacción:
   - reclama el token con `usedAt = now` (si otra petición lo usó primero,
     falla);
   - actualiza `passwordHash` con Argon2id y `passwordChangedAt`;
   - limpia `failedLoginAttempts` y `lockedUntil`;
   - marca como usados los demás enlaces pendientes del usuario;
   - revoca **todos** los refresh tokens activos (`revokedAt`, `revokedByIp`).
5. Registra `PASSWORD_RESET_SUCCESS` en `login_attempts` y
   `PASSWORD_RESET_COMPLETED` en `audit_logs` con el número de sesiones
   revocadas.
6. Responde con confirmación genérica. El usuario debe iniciar sesión de nuevo.

Los enlaces son de **un solo uso**. Un segundo intento con el mismo token
responde `400`. La expiración se controla en servidor con `expiresAt`.

## 7. Brevo (correo transaccional)

Variables:

| Variable | Descripción |
| -------- | ----------- |
| `BREVO_API_KEY` | Clave privada de Brevo. Vacía en desarrollo. |
| `BREVO_FROM_EMAIL` | Remitente verificado en Brevo. |
| `BREVO_FROM_NAME` | Nombre visible del remitente (`AutoMarket`). |
| `FRONTEND_URL` | URL pública del frontend para construir el enlace. |
| `PASSWORD_RESET_TOKEN_TTL_MINUTES` | Vigencia del enlace en minutos (`30`). |

Comportamiento:

- **Sin `BREVO_API_KEY`**: no se envía nada y **no se simula** un envío. El
  servicio devuelve `sent: false` con motivo `BREVO_NOT_CONFIGURED`; la
  auditoría guarda `emailDelivery: "NOT_SENT"`. El endpoint mantiene la misma
  respuesta genérica.
- **Con clave y remitente**: se llama a
  `POST https://api.brevo.com/v3/smtp/email` con un timeout de 10 segundos.
- **Error HTTP o de red**: se registra un warning genérico (sin correo, token ni
  enlace) y se audita `emailDelivery: "NOT_SENT"` con el motivo interno.
- El token y el enlace de recuperación **nunca** se escriben en logs.

No se inventaron credenciales: las variables quedan vacías en `.env.example`
hasta disponer de una cuenta real de Brevo.

## 8. Auditoría

### Eventos registrados

`login_attempts` (accesos):

| Evento | Significado |
| ------ | ----------- |
| `LOGIN_SUCCESS` | Inicio de sesión correcto (ingreso). |
| `LOGIN_FAILED` | Credenciales inválidas. |
| `CAPTCHA_FAILED` | Fallo del CAPTCHA visual. |
| `ACCOUNT_LOCKED` | Bloqueo por intentos fallidos. |
| `ACCOUNT_UNLOCKED` | Desbloqueo por expiración o por administrador. |
| `LOGOUT` | Cierre de sesión **explícito** (salida). |
| `PASSWORD_RESET_REQUEST` | Solicitud de recuperación. |
| `PASSWORD_RESET_SUCCESS` | Restablecimiento correcto o intento fallido. |

`audit_logs` (operaciones de seguridad):

| Acción | Significado |
| ------ | ----------- |
| `USER_REGISTERED` | Registro público. |
| `PASSWORD_RESET_REQUESTED` | Solicitud de recuperación (incluye estado del correo). |
| `PASSWORD_RESET_COMPLETED` | Contraseña restablecida y sesiones revocadas. |
| `SESSION_REFRESHED` | Renovación de sesión. |
| `SESSION_EXPIRED` | Refresh token expirado (salida por expiración). |
| `SESSION_REUSE_DETECTED` | Reutilización de refresh token; revocación global. |
| `SESSION_INVALIDATED` | Sesión invalidada por cuenta inactiva/eliminada. |
| `ACCOUNT_LOCKED` / `ACCOUNT_UNLOCKED` | Cambios de bloqueo. |
| `ACCOUNT_UNLOCKED_BY_ADMIN` | Desbloqueo administrativo. |
| `USER_SESSIONS_REVOKED_BY_ADMIN` | Revocación administrativa de sesiones. |

Cada evento incluye, cuando está disponible: usuario identificable
(`userId`/`actorId`), IP, User-Agent, navegador, sistema operativo, tipo de
evento, fecha/hora y metadatos no sensibles.

### Ingreso, salida y expiración

- `LOGIN_SUCCESS` es un **ingreso**.
- `LOGOUT` es una **salida explícita**.
- `SESSION_EXPIRED` es una **salida por expiración** del refresh token.
- Cerrar la pestaña o el navegador **no** genera un logout: el servidor no puede
  observar ese evento y no se inventa.
- La expiración del access token (15 minutos) no se registra porque el servidor
  no recibe una petición en ese momento; sí se registra la expiración del
  refresh token cuando se intenta usar.

### Endpoint administrativo

`GET /api/audit/logs` — solo Administrador con `audit:read`.

Parámetros:

| Parámetro | Tipo | Descripción |
| --------- | ---- | ----------- |
| `page` | entero 1-200 | Página (por defecto 1). |
| `pageSize` | entero 1-100 | Tamaño de página (por defecto 20). |
| `from` | ISO-8601 | Fecha/hora mínima. |
| `to` | ISO-8601 | Fecha/hora máxima. |
| `userId` | UUID | Usuario/actor. |
| `email` | correo | Búsqueda parcial por correo. |
| `event` | texto | Evento de acceso o acción de auditoría. |

Respuesta:

```json
{
  "items": [
    {
      "id": "uuid",
      "source": "access",
      "event": "LOGIN_SUCCESS",
      "label": "Inicio de sesión",
      "direction": "IN",
      "success": true,
      "user": { "id": "uuid", "email": "cliente@ejemplo.com", "fullName": "Cliente de Prueba" },
      "ip": "203.0.113.10",
      "userAgent": "Mozilla/5.0 ...",
      "browser": "Chrome",
      "os": "Windows 10/11",
      "createdAt": "2026-12-08T10:00:00.000Z",
      "failureReason": null,
      "entityType": null,
      "entityId": null,
      "metadata": { "captchaPassed": true, "emailAttempted": "cliente@ejemplo.com" }
    }
  ],
  "pagination": { "page": 1, "pageSize": 20, "total": 1, "totalPages": 1, "hasNextPage": false },
  "filters": { "from": null, "to": null, "userId": null, "email": null, "event": null }
}
```

El endpoint no devuelve contraseñas, hashes, tokens, cookies, secretos ni los
campos completos `before`/`after`. Los metadatos se sanean recursivamente
eliminando claves que contengan `password`, `token`, `secret`, `hash`,
`authorization`, `cookie` o `api-key`.

## 9. Variables de entorno

| Variable | Obligatoria | Descripción |
| -------- | :---------: | ----------- |
| `JWT_ACCESS_SECRET` | ✅ | Secreto de firma JWT (≥ 64 caracteres aleatorios). |
| `JWT_ACCESS_EXPIRES_IN` | — | Vida del access token (`15m`). |
| `REFRESH_TOKEN_TTL_DAYS` | — | Vida del refresh token (`7`). |
| `AUTH_MAX_LOGIN_ATTEMPTS` | — | Fallos antes del bloqueo (`3`). |
| `AUTH_LOCK_MINUTES` | — | Duración del bloqueo (`15`). |
| `COOKIE_SAME_SITE` | — | `lax`, `strict` o `none`. |
| `COOKIE_SECURE` | — | `true`/`false`; producción siempre `true`. |
| `FRONTEND_URL` | — | URL del frontend para el enlace de recuperación. |
| `PASSWORD_RESET_TOKEN_TTL_MINUTES` | — | Vigencia del enlace (`30`). |
| `BREVO_API_KEY` | — | Clave privada de Brevo. |
| `BREVO_FROM_EMAIL` | — | Remitente verificado en Brevo. |
| `BREVO_FROM_NAME` | — | Nombre visible (`AutoMarket`). |
| `CAPTCHA_SECRET` | — | Secreto HMAC del CAPTCHA; si falta se usa `JWT_ACCESS_SECRET`. |

Nunca deben versionarse valores reales. `.env` y `.env.local` están ignorados
por Git; `.env.example` solo contiene marcadores.

## 10. CAPTCHA visual propio

`GET /api/auth/captcha` devuelve `{ captchaToken, imageDataUrl, expiresInSeconds }`.
La imagen es un SVG generado como texto en el backend (sin fuentes del sistema
ni dependencias nativas), con 5 caracteres alfanuméricos sin `0`, `O`, `1`, `I`
ni `l`, rotación, colores y ruido.

El token es un HMAC-SHA256 (`node:crypto`) que incluye el hash del código, un
nonce único y una expiración de 5 minutos. La validación:

- Exige `captchaToken` y `captchaText` en login, registro y recuperación.
- Comprueba firma, expiración, código (sin distinguir mayúsculas) y nonce.
- Consume el nonce tras un canje correcto: el mismo token no puede reutilizarse.
- Registra `CAPTCHA_FAILED` en `login_attempts` con `captchaPassed: false`.
- Se ejecuta siempre, también en desarrollo; no hay omisión por configuración.

El frontend usa `apps/web/src/components/CaptchaField.jsx`, que solicita el
desafío, muestra la imagen, permite recargarla y expone `resetKey` para pedir
una nueva cuando falla el envío.

## 11. Seguridad aplicada

- **Validación estricta** con `ValidationPipe`: `whitelist`, `forbidNonWhitelisted`
  y `transform`. Campos como `role` o `roles` en el registro provocan `400`.
- **Normalización** de email (minúsculas, trim) y nombre completo.
- **Sanitización de salida**: nunca se devuelve `passwordHash`, tokens de
  refresco, tokens de recuperación ni metadatos internos.
- **Helmet** para cabeceras HTTP y CORS con orígenes explícitos y `credentials`.
- **Rate limiting** global (100 req/min) y por endpoint: registro 10/min, login
  20/min, refresh/logout 30/min, recuperación 5/min, restablecimiento 10/min.
- **Auditoría** de registro, accesos, sesiones, bloqueos, recuperación y cambios
  administrativos, sin datos sensibles.
- **Bloqueo** anti fuerza bruta y mensajes de error genéricos.
- **Recuperación** con token opaco, hash SHA-256 en base de datos, expiración,
  un solo uso y revocación global de sesiones.
- **Cookies** `HttpOnly`, `Secure` en producción y `SameSite` configurable.
- **Sin secretos en logs**: el logger solo registra mensajes genéricos.

## 12. Frontend

Archivos principales:

- `apps/web/src/context/AuthProvider.jsx`: sesión en memoria, refresh inicial,
  login, registro, logout y reintento automático ante `401`.
- `apps/web/src/lib/api.js`: cliente HTTP con `credentials: include` y errores
  normalizados.
- `apps/web/src/pages/Login.jsx` y `Register.jsx`: formularios responsivos,
  validación, fortaleza de contraseña, estados de carga y errores.
- `apps/web/src/pages/ForgotPassword.jsx`: solicitud de recuperación con
  validación, CAPTCHA visual, estado de carga y confirmación genérica.
- `apps/web/src/pages/ResetPassword.jsx`: lee `?token=`, valida la nueva
  contraseña y su confirmación, muestra fortaleza, estados de carga, enlace
  inválido/vencido y confirmación final.
- `apps/web/src/components/ProtectedRoute.jsx`: protege `/cuenta`.
- `apps/web/src/components/PasswordStrength.jsx`: indicador de fortaleza.
- `apps/web/src/components/CaptchaField.jsx`: CAPTCHA visual reutilizable.

Rutas:

- `/recuperar-password`: solicitar enlace.
- `/restablecer-password?token=...`: crear nueva contraseña.

El enlace «¿Olvidaste tu contraseña?» está disponible en la pantalla de login.

Al recargar la página se intenta `POST /api/auth/refresh`; si la cookie es
válida se recupera la sesión sin guardar tokens en el navegador. La ruta
`/cuenta` muestra el perfil, roles y una comprobación interactiva de los
endpoints RBAC.

## 13. Pruebas

Comando recomendado (API en ejecución y base Neon configurada):

```powershell
node scripts/auth-smoke-test.mjs
```

El script cubre, entre otros:

1. Solicitud de recuperación con correo existente: crea token hasheado,
   expiración y auditoría; respuesta genérica.
2. Correo inexistente: misma respuesta y ningún token nuevo.
3. Enlace válido: actualiza contraseña con Argon2id, marca el token como usado,
   revoca refresh tokens y registra auditoría.
4. Reutilización del mismo enlace: `400`.
5. Enlace expirado: `400`.
6. Contraseña débil o confirmación distinta: `400`.
7. Login con la nueva contraseña correcto; la anterior falla.
8. Sin Brevo configurado: no se simula envío (`emailDelivery=NOT_SENT`) y no se
   expone el token en respuesta ni en logs.
9. Endpoint de auditoría: admin `200`, vendedor/cliente `403`, paginación,
   filtros por fecha/usuario/tipo, campos de usuario/IP/navegador y ausencia de
   datos sensibles.
10. Logout explícito (`LOGOUT`) y expiración de refresh token
    (`SESSION_EXPIRED`) se distinguen en la auditoría.

También se mantienen las pruebas de registro, validación, duplicados, bloqueo,
RBAC, rotación/reutilización de refresh, logout y rate limiting de la Task 05.

Los usuarios de prueba usan el dominio `@autostest.dev` y se eliminan al
finalizar junto con sus intentos, tokens y auditoría generada por el propio
test; los roles y permisos base permanecen sembrados.

## 14. Limitaciones y pendientes

- Claves reales de Brevo pendientes de aprovisionamiento. El CAPTCHA ya no
  depende de claves externas.
- No se implementó CRUD de vehículos ni de usuarios (fuera de alcance).
- Se recomienda programar una limpieza periódica de refresh tokens expirados o
  revocados, `password_reset_tokens` antiguos y `login_attempts` antiguos.
- El logout revoca la sesión actual. Para cerrar todas las sesiones existe la
  operación administrativa `POST /api/users/:id/revoke-sessions`; el usuario
  final no tiene todavía un botón de «cerrar todas mis sesiones».
- Los cambios de rol se reflejan al renovar el access token (≤ 15 minutos) o al
  volver a iniciar sesión, porque los roles viajan en el JWT.
- Cerrar el navegador no se registra como logout; solo el logout explícito y la
  expiración observable del refresh token generan salida.
- En producción, rotar `JWT_ACCESS_SECRET`, usar HTTPS y revisar la política de
  `SameSite` según el dominio final.

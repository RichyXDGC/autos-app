/*
 * Prueba integral de autenticación/RBAC contra la API en ejecución y Neon.
 * Uso: node scripts/auth-smoke-test.mjs
 *
 * Crea usuarios de prueba con el dominio @autostest.dev y los elimina al
 * finalizar. No imprime secretos, contraseñas ni tokens.
 */
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { argon2id, hash as argonHash } from 'argon2';
import { PrismaClient } from '@prisma/client';

const BASE_URL = process.env.AUTH_TEST_BASE_URL ?? 'http://localhost:3000/api';
const TEST_DOMAIN = 'autostest.dev';
const STAMP = Date.now();
const RUN_ID = `smoke-${STAMP}`;

function loadEnv() {
  for (const file of ['.env.local', '.env']) {
    let raw;
    try {
      raw = readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    for (const line of raw.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!match || process.env[match[1]] !== undefined) {
        continue;
      }
      let value = match[2];
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      process.env[match[1]] = value;
    }
  }
}

loadEnv();

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: (() => {
        const url = new URL(process.env.DATABASE_URL);
        if (!url.searchParams.has('connect_timeout')) {
          url.searchParams.set('connect_timeout', '20');
        }
        return url.toString();
      })(),
    },
  },
});
const results = [];
let cookie = '';

function record(name, ok, details = '') {
  results.push({ name, ok });
  const suffix = details ? ` :: ${details}` : '';
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${name}${suffix}`);
}

const CAPTCHA_ENDPOINTS = new Set([
  '/auth/login',
  '/auth/register',
  '/auth/forgot-password',
  '/auth/reset-password',
]);

/**
 * Obtiene un CAPTCHA y extrae el código del SVG. Es exclusivo para pruebas
 * automatizadas: el flujo real lo resuelve una persona desde la interfaz.
 */
async function fetchCaptcha(forwardedFor) {
  const headers = {};
  if (forwardedFor) {
    headers['x-forwarded-for'] = forwardedFor;
  }
  const response = await fetch(`${BASE_URL}/auth/captcha`, { headers });
  if (!response.ok) {
    throw new Error(`No se pudo obtener CAPTCHA: status=${response.status}`);
  }
  const data = await response.json();
  const svg = Buffer.from(data.imageDataUrl.split(',')[1], 'base64').toString('utf8');
  const chars = [...svg.matchAll(/>([A-Z0-9])<\/text>/g)].map((match) => match[1]);
  if (chars.length !== 5) {
    throw new Error(`CAPTCHA ilegible: se encontraron ${chars.length} caracteres`);
  }
  return { captchaToken: data.captchaToken, captchaText: chars.join('') };
}

async function request(path, { method = 'GET', body, token, forwardedFor } = {}) {
  const headers = {};
  let payload = body;
  if (CAPTCHA_ENDPOINTS.has(path) && method !== 'GET') {
    payload = { ...(body ?? {}), ...(await fetchCaptcha(forwardedFor)) };
  }
  if (payload !== undefined) {
    headers['content-type'] = 'application/json';
  }
  if (token) {
    headers.authorization = `Bearer ${token}`;
  }
  if (cookie) {
    headers.cookie = cookie;
  }
  if (forwardedFor) {
    headers['x-forwarded-for'] = forwardedFor;
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: payload === undefined ? undefined : JSON.stringify(payload),
    redirect: 'manual',
  });

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  return {
    status: response.status,
    data,
    setCookies: response.headers.getSetCookie?.() ?? [],
  };
}

function captureRefreshCookie(setCookies) {
  const found = setCookies.find((value) => value.startsWith('autos_refresh_token='));
  if (!found) {
    return null;
  }
  const pair = found.split(';')[0];
  if (!pair.split('=')[1]) {
    cookie = '';
    return null;
  }
  cookie = pair;
  return { pair, raw: found };
}

function resetCookie() {
  cookie = '';
}

function emailFor(prefix) {
  return `${prefix}.${STAMP}@${TEST_DOMAIN}`;
}

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

function opaqueToken() {
  return randomBytes(48).toString('base64url');
}

async function createPasswordResetToken(userId, { expiresInMs = 30 * 60_000, usedAt = null } = {}) {
  const token = opaqueToken();
  const tokenHash = sha256(token);
  await prisma.passwordResetToken.create({
    data: {
      userId,
      tokenHash,
      expiresAt: new Date(Date.now() + expiresInMs),
      usedAt,
      createdByIp: '203.0.113.77',
      userAgent: TEST_USER_AGENT,
    },
  });
  return { token, tokenHash };
}

async function createExpiredRefreshToken(userId) {
  const token = opaqueToken();
  await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() - 60_000),
      createdByIp: '203.0.113.77',
      userAgent: TEST_USER_AGENT,
    },
  });
  return token;
}

async function createUserWithRole({ email, password, roleName, firstName }) {
  const role = await prisma.role.findUnique({ where: { name: roleName } });
  if (!role) {
    throw new Error(`Rol ${roleName} no encontrado; el API debe haberlo sembrado`);
  }
  const passwordHash = await argonHash(password, {
    type: argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
  return prisma.user.create({
    data: {
      email,
      passwordHash,
      firstName,
      lastName: 'Prueba',
      status: 'ACTIVE',
      roles: { create: { roleId: role.id } },
    },
  });
}

const STRONG_PASSWORD = 'ClaveSegura#2026';
const SELLER_PASSWORD = 'Vendedor#Seguro2026';
const ADMIN_PASSWORD = 'Admin#Seguro2026';
const LOCK_PASSWORD = 'Bloqueo#Seguro2026';
const NEW_PASSWORD = 'NuevaClave#2026';
const TEST_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function main() {
  console.log(`API: ${BASE_URL}`);
  console.log(`Ejecución: ${RUN_ID}`);

  // Limpieza de restos de ejecuciones anteriores del propio test.
  const previous = await prisma.user.findMany({
    where: { email: { endsWith: `@${TEST_DOMAIN}` } },
    select: { id: true },
  });
  if (previous.length > 0) {
    await prisma.user.deleteMany({ where: { id: { in: previous.map((user) => user.id) } } });
  }

  // ---------------------------------------------------------------- 1. Validación
  let response = await request('/auth/register', {
    method: 'POST',
    body: { fullName: 'Prueba Uno', email: 'correo-invalido', password: STRONG_PASSWORD, confirmPassword: STRONG_PASSWORD },
  });
  record('Registro rechaza correo inválido (400)', response.status === 400, `status=${response.status}`);

  response = await request('/auth/register', {
    method: 'POST',
    body: { fullName: 'Prueba Dos', email: emailFor('debil'), password: 'debil', confirmPassword: 'debil' },
  });
  record('Registro rechaza contraseña débil (400)', response.status === 400, `status=${response.status}`);

  response = await request('/auth/register', {
    method: 'POST',
    body: {
      fullName: 'Prueba Tres',
      email: emailFor('desmatch'),
      password: STRONG_PASSWORD,
      confirmPassword: 'OtraClave#2026',
    },
  });
  record('Registro rechaza confirmación distinta (400)', response.status === 400, `status=${response.status}`);

  const escalationEmail = emailFor('escalada');
  response = await request('/auth/register', {
    method: 'POST',
    body: {
      fullName: 'Prueba Escalada',
      email: escalationEmail,
      password: STRONG_PASSWORD,
      confirmPassword: STRONG_PASSWORD,
      role: 'Administrador',
      roles: ['Administrador'],
    },
  });
  record(
    'Registro rechaza campos de escalada de privilegios (400)',
    response.status === 400,
    `status=${response.status}`,
  );
  const escalationUser = await prisma.user.findUnique({ where: { email: escalationEmail } });
  record('El intento de escalada no creó usuario', escalationUser === null);

  // ---------------------------------------------------------- 2. Registro válido
  const clientEmail = emailFor('cliente');
  response = await request('/auth/register', {
    method: 'POST',
    body: {
      fullName: 'Cliente   de Prueba',
      email: `  ${clientEmail.toUpperCase()}  `,
      password: STRONG_PASSWORD,
      confirmPassword: STRONG_PASSWORD,
    },
  });
  record('Registro válido devuelve 201', response.status === 201, `status=${response.status}`);
  record(
    'Respuesta de registro no expone hash ni contraseña',
    response.status === 201 &&
      response.data?.user?.passwordHash === undefined &&
      JSON.stringify(response.data).includes('passwordHash') === false,
  );

  const client = await prisma.user.findUnique({
    where: { email: clientEmail },
    include: { roles: { include: { role: true } } },
  });
  record('Usuario persistido en Neon con email normalizado', Boolean(client), client?.email);
  record('Nombre normalizado a firstName/lastName', client?.firstName === 'Cliente' && client?.lastName === 'de Prueba');
  record('Contraseña almacenada solo como hash Argon2id', Boolean(client?.passwordHash?.startsWith('$argon2id$')));
  record(
    'El hash no contiene la contraseña en claro',
    Boolean(client?.passwordHash) && !client.passwordHash.includes(STRONG_PASSWORD),
  );
  record(
    'Registro público asigna únicamente el rol Cliente',
    client?.roles.length === 1 && client.roles[0].role.name === 'Cliente',
    client?.roles.map((item) => item.role.name).join(','),
  );

  const audit = await prisma.auditLog.findFirst({
    where: { actorId: client?.id, action: 'USER_REGISTERED' },
    orderBy: { createdAt: 'desc' },
  });
  record('Registro genera AuditLog USER_REGISTERED', Boolean(audit));

  // ------------------------------------------------------------ 3. Email duplicado
  response = await request('/auth/register', {
    method: 'POST',
    body: {
      fullName: 'Duplicado Prueba',
      email: clientEmail,
      password: STRONG_PASSWORD,
      confirmPassword: STRONG_PASSWORD,
    },
  });
  record('Correo duplicado devuelve 409', response.status === 409, `status=${response.status}`);

  // -------------------------------------------------------------- 4. Login fallido
  resetCookie();
  response = await request('/auth/login', {
    method: 'POST',
    body: { email: clientEmail, password: 'ClaveIncorrecta#1' },
  });
  record('Login con contraseña incorrecta devuelve 401', response.status === 401, `status=${response.status}`);
  record(
    'Error de login es genérico y no revela existencia',
    response.data?.message === 'Correo o contraseña incorrectos.',
    response.data?.message,
  );
  record('Login fallido no emite cookie de sesión', captureRefreshCookie(response.setCookies) === null);

  // ------------------------------------------------------------- 5. Login correcto
  resetCookie();
  response = await request('/auth/login', {
    method: 'POST',
    body: { email: clientEmail, password: STRONG_PASSWORD },
  });
  record('Login correcto devuelve 200', response.status === 200, `status=${response.status}`);
  const clientToken = response.data?.accessToken;
  record('Login entrega access token', typeof clientToken === 'string' && clientToken.split('.').length === 3);
  const clientCookie = captureRefreshCookie(response.setCookies);
  record('Login establece cookie de refresh', Boolean(clientCookie));
  record(
    'Cookie es HttpOnly, SameSite=Lax y Path=/api/auth',
    Boolean(
      clientCookie &&
        /HttpOnly/i.test(clientCookie.raw) &&
        /SameSite=Lax/i.test(clientCookie.raw) &&
        /Path=\/api\/auth/i.test(clientCookie.raw),
    ),
    clientCookie?.raw.replace(/autos_refresh_token=[^;]+/, 'autos_refresh_token=<oculto>'),
  );
  record('Cookie no es Secure en desarrollo (documentado)', Boolean(clientCookie && !/;\s*Secure/i.test(clientCookie.raw)));

  const rawRefreshToken = clientCookie?.pair.split('=')[1] ?? '';
  const storedToken = await prisma.refreshToken.findFirst({
    where: { userId: client.id },
    orderBy: { createdAt: 'desc' },
  });
  record('Refresh token se guarda solo como hash', Boolean(storedToken) && storedToken.tokenHash !== rawRefreshToken);
  record(
    'El hash del refresh token es SHA-256 hexadecimal',
    Boolean(storedToken) && /^[a-f0-9]{64}$/.test(storedToken.tokenHash),
  );

  // --------------------------------------------------------------- 6. /auth/me
  response = await request('/auth/me', { token: clientToken });
  record('GET /auth/me con token devuelve el usuario', response.status === 200 && response.data?.user?.email === clientEmail);
  resetCookie();
  response = await request('/auth/me');
  record('GET /auth/me sin token devuelve 401', response.status === 401, `status=${response.status}`);
  response = await request('/auth/me', { token: 'token.invalido.falso' });
  record('GET /auth/me con token inválido devuelve 401', response.status === 401, `status=${response.status}`);

  // ------------------------------------------------------------------ 7. RBAC
  const sellerEmail = emailFor('vendedor');
  const adminEmail = emailFor('admin');
  await createUserWithRole({
    email: sellerEmail,
    password: SELLER_PASSWORD,
    roleName: 'Vendedor',
    firstName: 'Vendedor',
  });
  await createUserWithRole({
    email: adminEmail,
    password: ADMIN_PASSWORD,
    roleName: 'Administrador',
    firstName: 'Admin',
  });

  resetCookie();
  let login = await request('/auth/login', {
    method: 'POST',
    body: { email: sellerEmail, password: SELLER_PASSWORD },
  });
  const sellerToken = login.data?.accessToken;
  record('Login de Vendedor correcto', login.status === 200 && Boolean(sellerToken), `status=${login.status}`);

  response = await request('/users/commercial', { token: sellerToken });
  record('Vendedor accede a /users/commercial (200)', response.status === 200, `status=${response.status}`);
  response = await request('/users/admin', { token: sellerToken });
  record('Vendedor NO accede a /users/admin (403)', response.status === 403, `status=${response.status}`);
  response = await request('/users/audit', { token: sellerToken });
  record('Vendedor NO accede a /users/audit (403)', response.status === 403, `status=${response.status}`);

  resetCookie();
  login = await request('/auth/login', {
    method: 'POST',
    body: { email: adminEmail, password: ADMIN_PASSWORD },
  });
  const adminToken = login.data?.accessToken;
  record('Login de Administrador correcto', login.status === 200 && Boolean(adminToken), `status=${login.status}`);

  response = await request('/users/admin', { token: adminToken });
  record('Administrador accede a /users/admin (200)', response.status === 200, `status=${response.status}`);
  response = await request('/users/audit', { token: adminToken });
  record('Administrador accede a /users/audit por permiso (200)', response.status === 200, `status=${response.status}`);
  response = await request('/users/commercial', { token: adminToken });
  record('Administrador accede a /users/commercial (200)', response.status === 200, `status=${response.status}`);

  response = await request('/users/client', { token: clientToken });
  record('Cliente accede a /users/client (200)', response.status === 200, `status=${response.status}`);
  response = await request('/users/admin', { token: clientToken });
  record('Cliente NO accede a /users/admin (403)', response.status === 403, `status=${response.status}`);
  response = await request('/users/audit', { token: clientToken });
  record('Cliente NO accede a /users/audit (403)', response.status === 403, `status=${response.status}`);
  response = await request('/users/admin');
  record('Endpoint protegido sin token devuelve 401', response.status === 401, `status=${response.status}`);

  // ---------------------------------------------------------- 8. Bloqueo por fuerza bruta
  const lockEmail = emailFor('bloqueo');
  response = await request('/auth/register', {
    method: 'POST',
    body: {
      fullName: 'Bloqueo Prueba',
      email: lockEmail,
      password: LOCK_PASSWORD,
      confirmPassword: LOCK_PASSWORD,
    },
  });
  record('Usuario de prueba de bloqueo creado', response.status === 201, `status=${response.status}`);

  resetCookie();
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    response = await request('/auth/login', {
      method: 'POST',
      body: { email: lockEmail, password: `Incorrecta#${attempt}` },
    });
    record(`Intento fallido ${attempt} devuelve 401`, response.status === 401, `status=${response.status}`);
  }

  let lockUser = await prisma.user.findUnique({ where: { email: lockEmail } });
  const lockedUntil = lockUser?.lockedUntil ? new Date(lockUser.lockedUntil).getTime() : 0;
  record('Tras 3 fallos failedLoginAttempts es 3', lockUser?.failedLoginAttempts === 3, String(lockUser?.failedLoginAttempts));
  record('Tras 3 fallos la cuenta queda bloqueada 15 minutos', lockedUntil > Date.now() + 10 * 60_000, new Date(lockedUntil).toISOString());

  response = await request('/auth/login', {
    method: 'POST',
    body: { email: lockEmail, password: LOCK_PASSWORD },
  });
  record(
    'Cuenta bloqueada rechaza incluso la contraseña correcta (401)',
    response.status === 401,
    `status=${response.status}`,
  );

  const lockAttempts = await prisma.loginAttempt.findMany({
    where: { userId: lockUser.id },
    orderBy: { createdAt: 'asc' },
    select: { event: true, success: true },
  });
  record(
    'LoginAttempt registra los 4 intentos y el evento ACCOUNT_LOCKED',
    lockAttempts.length === 4 &&
      lockAttempts.filter((item) => item.event === 'ACCOUNT_LOCKED').length >= 1 &&
      lockAttempts.every((item) => item.success === false),
    lockAttempts.map((item) => item.event).join(','),
  );

  // Simula el fin del bloqueo para verificar la recuperación.
  await prisma.user.update({
    where: { id: lockUser.id },
    data: { lockedUntil: new Date(Date.now() - 60_000) },
  });
  response = await request('/auth/login', {
    method: 'POST',
    body: { email: lockEmail, password: LOCK_PASSWORD },
  });
  record('Al expirar el bloqueo el login correcto funciona (200)', response.status === 200, `status=${response.status}`);
  lockUser = await prisma.user.findUnique({ where: { email: lockEmail } });
  record(
    'Login correcto reinicia intentos y bloqueo',
    lockUser?.failedLoginAttempts === 0 && lockUser?.lockedUntil === null,
    `attempts=${lockUser?.failedLoginAttempts}, lockedUntil=${lockUser?.lockedUntil}`,
  );

  // ------------------------------------------------- 9. Rotación y reutilización
  resetCookie();
  login = await request('/auth/login', {
    method: 'POST',
    body: { email: clientEmail, password: STRONG_PASSWORD },
  });
  captureRefreshCookie(login.setCookies);
  const oldCookie = cookie;

  response = await request('/auth/refresh', { method: 'POST' });
  record('Refresh válido devuelve 200 y nuevo access token', response.status === 200 && Boolean(response.data?.accessToken));
  const rotatedCookie = captureRefreshCookie(response.setCookies);
  record('Refresh rota la cookie (token distinto)', Boolean(rotatedCookie) && rotatedCookie.pair !== oldCookie);

  cookie = oldCookie;
  response = await request('/auth/refresh', { method: 'POST' });
  record('Reutilizar el refresh token anterior devuelve 401', response.status === 401, `status=${response.status}`);
  const activeAfterReuse = await prisma.refreshToken.count({
    where: { userId: client.id, revokedAt: null },
  });
  record('La reutilización revoca todas las sesiones del usuario', activeAfterReuse === 0, `activas=${activeAfterReuse}`);

  cookie = rotatedCookie?.pair ?? '';
  response = await request('/auth/refresh', { method: 'POST' });
  record('El token rotado también queda revocado tras la reutilización', response.status === 401, `status=${response.status}`);

  // -------------------------------------------------------------- 10. Logout
  resetCookie();
  login = await request('/auth/login', {
    method: 'POST',
    body: { email: clientEmail, password: STRONG_PASSWORD },
  });
  captureRefreshCookie(login.setCookies);
  const logoutCookie = cookie;

  response = await request('/auth/logout', { method: 'POST' });
  record('Logout devuelve 200', response.status === 200, `status=${response.status}`);
  record('Logout limpia la cookie', response.setCookies.some((value) => value.startsWith('autos_refresh_token=;')));

  cookie = logoutCookie;
  response = await request('/auth/refresh', { method: 'POST' });
  record('Refresh posterior al logout devuelve 401', response.status === 401, `status=${response.status}`);

  // ------------------------------------------- 11. Recuperación de contraseña
  const forgotUnknownEmail = emailFor('recuperacion-inexistente');
  resetCookie();
  response = await request('/auth/forgot-password', {
    method: 'POST',
    body: { email: clientEmail },
  });
  record(
    'Solicitud de recuperación con correo existente devuelve 200',
    response.status === 200,
    `status=${response.status}`,
  );
  const genericResetMessage =
    'Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.';
  record(
    'Respuesta de recuperación es siempre genérica',
    response.data?.message === genericResetMessage,
    response.data?.message,
  );

  const requestedTokens = await prisma.passwordResetToken.findMany({
    where: { userId: client.id },
    orderBy: { createdAt: 'desc' },
  });
  const requestedToken = requestedTokens[0];
  record('La solicitud crea un token de recuperación', Boolean(requestedToken));
  record(
    'El token de recuperación se guarda solo como hash SHA-256',
    Boolean(requestedToken && /^[a-f0-9]{64}$/.test(requestedToken.tokenHash)),
  );
  record(
    'El token de recuperación tiene expiración futura',
    Boolean(requestedToken && new Date(requestedToken.expiresAt).getTime() > Date.now()),
  );
  const forgotResponseText = JSON.stringify(response.data);
  record(
    'La respuesta de recuperación no expone token ni hash',
    !forgotResponseText.includes('token') &&
      !forgotResponseText.includes(requestedToken?.tokenHash ?? '__no_hash__'),
  );
  const resetRequestAudit = await prisma.auditLog.findFirst({
    where: { actorId: client.id, action: 'PASSWORD_RESET_REQUESTED' },
    orderBy: { createdAt: 'desc' },
  });
  record('La solicitud de recuperación se audita', Boolean(resetRequestAudit));
  record(
    'Sin Brevo no se simula un envío exitoso',
    resetRequestAudit?.metadata?.emailDelivery === 'NOT_SENT',
    JSON.stringify(resetRequestAudit?.metadata),
  );

  const tokenCountBeforeUnknown = await prisma.passwordResetToken.count({
    where: { userId: client.id },
  });
  response = await request('/auth/forgot-password', {
    method: 'POST',
    body: { email: forgotUnknownEmail },
  });
  const tokenCountAfterUnknown = await prisma.passwordResetToken.count({
    where: { userId: client.id },
  });
  record(
    'Correo inexistente responde igual (200 y mensaje genérico)',
    response.status === 200 && response.data?.message === genericResetMessage,
    `status=${response.status}`,
  );
  record(
    'Correo inexistente no crea un token de recuperación',
    tokenCountBeforeUnknown === tokenCountAfterUnknown,
  );
  const unknownResetAttempt = await prisma.loginAttempt.findFirst({
    where: { emailAttempted: forgotUnknownEmail, event: 'PASSWORD_RESET_REQUEST' },
    orderBy: { createdAt: 'desc' },
  });
  record(
    'La solicitud de correo inexistente se audita sin usuario',
    Boolean(unknownResetAttempt) && unknownResetAttempt.userId === null,
  );

  const invalidResetToken = opaqueToken();
  response = await request('/auth/reset-password', {
    method: 'POST',
    body: { token: invalidResetToken, password: NEW_PASSWORD, confirmPassword: NEW_PASSWORD },
  });
  record(
    'Token de recuperación inválido devuelve 400',
    response.status === 400,
    `status=${response.status}`,
  );

  const weakReset = await createPasswordResetToken(client.id);
  response = await request('/auth/reset-password', {
    method: 'POST',
    body: { token: weakReset.token, password: 'debil', confirmPassword: 'debil' },
  });
  record(
    'Restablecimiento rechaza contraseña débil (400)',
    response.status === 400,
    `status=${response.status}`,
  );
  const mismatchReset = await createPasswordResetToken(client.id);
  response = await request('/auth/reset-password', {
    method: 'POST',
    body: {
      token: mismatchReset.token,
      password: NEW_PASSWORD,
      confirmPassword: 'OtraClave#2026',
    },
  });
  record(
    'Restablecimiento rechaza confirmación distinta (400)',
    response.status === 400,
    `status=${response.status}`,
  );

  // Crea una sesión activa para comprobar la revocación global.
  resetCookie();
  let resetLogin = await request('/auth/login', {
    method: 'POST',
    body: { email: clientEmail, password: STRONG_PASSWORD },
  });
  captureRefreshCookie(resetLogin.setCookies);
  const preResetCookie = cookie;
  const activeSessionsBeforeReset = await prisma.refreshToken.count({
    where: { userId: client.id, revokedAt: null },
  });
  record(
    'Existe una sesión activa antes de restablecer',
    activeSessionsBeforeReset > 0,
    `activas=${activeSessionsBeforeReset}`,
  );

  const validReset = await createPasswordResetToken(client.id);
  const clientBeforeReset = await prisma.user.findUnique({ where: { id: client.id } });
  response = await request('/auth/reset-password', {
    method: 'POST',
    body: { token: validReset.token, password: NEW_PASSWORD, confirmPassword: NEW_PASSWORD },
  });
  record('Restablecimiento válido devuelve 200', response.status === 200, `status=${response.status}`);

  const usedResetToken = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: validReset.tokenHash },
  });
  record('El token de recuperación queda marcado como usado', Boolean(usedResetToken?.usedAt));
  const clientAfterReset = await prisma.user.findUnique({ where: { id: client.id } });
  record(
    'La nueva contraseña se guarda con Argon2id',
    Boolean(clientAfterReset?.passwordHash?.startsWith('$argon2id$')) &&
      clientAfterReset.passwordHash !== clientBeforeReset?.passwordHash,
  );
  record('passwordChangedAt se actualiza', Boolean(clientAfterReset?.passwordChangedAt));
  const activeSessionsAfterReset = await prisma.refreshToken.count({
    where: { userId: client.id, revokedAt: null },
  });
  record(
    'El restablecimiento revoca todas las sesiones activas',
    activeSessionsAfterReset === 0,
    `activas=${activeSessionsAfterReset}`,
  );

  cookie = preResetCookie;
  response = await request('/auth/refresh', { method: 'POST' });
  record(
    'El refresh token anterior deja de funcionar tras restablecer',
    response.status === 401,
    `status=${response.status}`,
  );

  const resetCompletedAudit = await prisma.auditLog.findFirst({
    where: { actorId: client.id, action: 'PASSWORD_RESET_COMPLETED' },
    orderBy: { createdAt: 'desc' },
  });
  record(
    'El restablecimiento se audita con sesiones revocadas',
    Boolean(resetCompletedAudit) && resetCompletedAudit?.metadata?.sessionsRevoked >= 1,
  );
  const resetSuccessAttempt = await prisma.loginAttempt.findFirst({
    where: { userId: client.id, event: 'PASSWORD_RESET_SUCCESS', success: true },
    orderBy: { createdAt: 'desc' },
  });
  record('El restablecimiento correcto queda en login_attempts', Boolean(resetSuccessAttempt));

  response = await request('/auth/reset-password', {
    method: 'POST',
    body: { token: validReset.token, password: NEW_PASSWORD, confirmPassword: NEW_PASSWORD },
  });
  record(
    'El enlace de recuperación es de un solo uso (400)',
    response.status === 400,
    `status=${response.status}`,
  );

  const expiredReset = await createPasswordResetToken(client.id, { expiresInMs: -60_000 });
  response = await request('/auth/reset-password', {
    method: 'POST',
    body: { token: expiredReset.token, password: NEW_PASSWORD, confirmPassword: NEW_PASSWORD },
  });
  record('Un enlace expirado se rechaza (400)', response.status === 400, `status=${response.status}`);

  resetCookie();
  response = await request('/auth/login', {
    method: 'POST',
    body: { email: clientEmail, password: STRONG_PASSWORD },
  });
  record(
    'La contraseña anterior deja de funcionar (401)',
    response.status === 401,
    `status=${response.status}`,
  );

  resetCookie();
  resetLogin = await request('/auth/login', {
    method: 'POST',
    body: { email: clientEmail, password: NEW_PASSWORD },
  });
  record(
    'La nueva contraseña permite iniciar sesión (200)',
    resetLogin.status === 200,
    `status=${resetLogin.status}`,
  );
  captureRefreshCookie(resetLogin.setCookies);
  const newPasswordAccessToken = resetLogin.data?.accessToken;

  // ------------------------------------------ 12. Auditoría de sesiones
  const refreshAuditSince = new Date();
  response = await request('/auth/refresh', { method: 'POST' });
  record('La renovación de sesión devuelve 200', response.status === 200, `status=${response.status}`);
  captureRefreshCookie(response.setCookies);
  const refreshedAudit = await prisma.auditLog.findFirst({
    where: {
      actorId: client.id,
      action: 'SESSION_REFRESHED',
      createdAt: { gte: refreshAuditSince },
    },
    orderBy: { createdAt: 'desc' },
  });
  record('La renovación de sesión se audita', Boolean(refreshedAudit));

  const expiredSessionToken = await createExpiredRefreshToken(client.id);
  cookie = `autos_refresh_token=${expiredSessionToken}`;
  const expiryAuditSince = new Date();
  response = await request('/auth/refresh', { method: 'POST' });
  record(
    'Un refresh token expirado devuelve 401',
    response.status === 401,
    `status=${response.status}`,
  );
  const expiredAudit = await prisma.auditLog.findFirst({
    where: {
      actorId: client.id,
      action: 'SESSION_EXPIRED',
      createdAt: { gte: expiryAuditSince },
    },
    orderBy: { createdAt: 'desc' },
  });
  record('La expiración se audita como SESSION_EXPIRED', Boolean(expiredAudit));
  const logoutAudit = await prisma.loginAttempt.findFirst({
    where: { userId: client.id, event: 'LOGOUT' },
    orderBy: { createdAt: 'desc' },
  });
  record(
    'El logout explícito se distingue de la expiración',
    Boolean(logoutAudit) &&
      logoutAudit.event === 'LOGOUT' &&
      Boolean(expiredAudit) &&
      expiredAudit.action === 'SESSION_EXPIRED',
  );

  // ------------------------------- 13. Endpoint administrativo de auditoría
  response = await request('/audit/logs?page=1&pageSize=20', { token: adminToken });
  const auditPage = response.data;
  record(
    'Administrador accede a /audit/logs (200)',
    response.status === 200,
    `status=${response.status}`,
  );
  record(
    'La auditoría devuelve paginación',
    auditPage?.pagination?.page === 1 &&
      auditPage?.pagination?.pageSize === 20 &&
      auditPage?.pagination?.total > 0,
  );
  const auditItems = auditPage?.items ?? [];
  record(
    'La auditoría muestra usuario, IP, navegador, tipo y fecha',
    auditItems.some(
      (item) => item.user?.email && item.ip && item.browser && item.event && item.createdAt,
    ),
  );
  record(
    'La auditoría distingue ingreso y salida',
    auditItems.some((item) => item.direction === 'IN') &&
      auditItems.some((item) => item.direction === 'OUT'),
  );
  const auditText = JSON.stringify(auditPage ?? {});
  record(
    'La auditoría no expone tokens, hashes, cookies ni contraseñas',
    !/passwordHash|tokenHash|accessToken|refreshToken|authorization|cookie/i.test(auditText) &&
      !auditText.includes('"before"') &&
      !auditText.includes('"after"'),
  );

  response = await request(`/audit/logs?userId=${client.id}&event=LOGIN_SUCCESS&pageSize=10`, {
    token: adminToken,
  });
  record(
    'Filtro por usuario y tipo de evento funciona',
    response.status === 200 &&
      (response.data?.items ?? []).length > 0 &&
      (response.data?.items ?? []).every(
        (item) => item.event === 'LOGIN_SUCCESS' && item.user?.id === client.id,
      ),
  );

  const fromFilter = new Date(Date.now() - 86_400_000).toISOString();
  const toFilter = new Date(Date.now() + 3_600_000).toISOString();
  response = await request(
    `/audit/logs?from=${encodeURIComponent(fromFilter)}&to=${encodeURIComponent(toFilter)}&pageSize=10`,
    { token: adminToken },
  );
  record(
    'Filtro por rango de fechas funciona',
    response.status === 200 && (response.data?.items ?? []).length > 0,
  );

  response = await request('/audit/logs', { token: sellerToken });
  record('Vendedor NO accede a /audit/logs (403)', response.status === 403, `status=${response.status}`);
  response = await request('/audit/logs', { token: newPasswordAccessToken });
  record('Cliente NO accede a /audit/logs (403)', response.status === 403, `status=${response.status}`);
  response = await request('/audit/logs');
  record('/audit/logs sin token devuelve 401', response.status === 401, `status=${response.status}`);

  // -------------------------- 14. Cambios administrativos de seguridad
  await prisma.user.update({
    where: { id: client.id },
    data: { failedLoginAttempts: 3, lockedUntil: new Date(Date.now() + 10 * 60_000) },
  });
  response = await request(`/users/${client.id}/unlock`, { method: 'POST', token: sellerToken });
  record(
    'Vendedor NO puede desbloquear cuentas (403)',
    response.status === 403,
    `status=${response.status}`,
  );

  response = await request(`/users/${client.id}/unlock`, { method: 'POST', token: adminToken });
  record(
    'Administrador desbloquea la cuenta (200)',
    response.status === 200,
    `status=${response.status}`,
  );
  const unlockedClient = await prisma.user.findUnique({ where: { id: client.id } });
  record(
    'El desbloqueo administrativo limpia bloqueo e intentos',
    unlockedClient?.failedLoginAttempts === 0 && unlockedClient?.lockedUntil === null,
  );
  const adminUnlockAudit = await prisma.auditLog.findFirst({
    where: { action: 'ACCOUNT_UNLOCKED_BY_ADMIN', entityId: client.id },
    orderBy: { createdAt: 'desc' },
  });
  record('El desbloqueo administrativo se audita', Boolean(adminUnlockAudit));

  resetCookie();
  resetLogin = await request('/auth/login', {
    method: 'POST',
    body: { email: clientEmail, password: NEW_PASSWORD },
  });
  captureRefreshCookie(resetLogin.setCookies);
  response = await request(`/users/${client.id}/revoke-sessions`, {
    method: 'POST',
    token: adminToken,
  });
  record(
    'Administrador revoca sesiones (200)',
    response.status === 200,
    `status=${response.status}`,
  );
  record(
    'La revocación administrativa informa sesiones revocadas',
    response.data?.revokedSessions >= 1,
    `revocadas=${response.data?.revokedSessions}`,
  );
  const adminRevokeAudit = await prisma.auditLog.findFirst({
    where: { action: 'USER_SESSIONS_REVOKED_BY_ADMIN', entityId: client.id },
    orderBy: { createdAt: 'desc' },
  });
  record('La revocación administrativa se audita', Boolean(adminRevokeAudit));

  // --------------------------------------------------------- 15. Rate limiting
  const forwardedFor = `203.0.113.${(STAMP % 200) + 20}`;
  let sawRateLimit = false;
  let rateLimitStatus = 0;
  for (let attempt = 0; attempt < 22; attempt += 1) {
    resetCookie();
    response = await request('/auth/login', {
      method: 'POST',
      forwardedFor,
      body: { email: `nadie.${attempt}.${STAMP}@${TEST_DOMAIN}`, password: 'NoExiste#2026' },
    });
    rateLimitStatus = response.status;
    if (response.status === 429) {
      sawRateLimit = true;
      break;
    }
  }
  record('Rate limiting bloquea intentos masivos (429)', sawRateLimit, `status=${rateLimitStatus}`);

  // --------------------------------------------------- 12. Estado final en Neon
  const roles = await prisma.role.findMany({ select: { name: true }, orderBy: { name: 'asc' } });
  record(
    'Roles base sembrados en Neon',
    ['Administrador', 'Cliente', 'Vendedor'].every((name) => roles.some((role) => role.name === name)),
    roles.map((role) => role.name).join(','),
  );
  const permissionCount = await prisma.permission.count();
  record('Permisos base sembrados en Neon', permissionCount >= 12, `permisos=${permissionCount}`);
  const rolePermissionCount = await prisma.rolePermission.count();
  record('Relaciones rol-permiso presentes', rolePermissionCount > 0, `relaciones=${rolePermissionCount}`);

  // Limpieza: solo datos creados por este test.
  const testUsers = await prisma.user.findMany({
    where: { email: { endsWith: `@${TEST_DOMAIN}` } },
    select: { id: true },
  });
  const testUserIds = testUsers.map((user) => user.id);
  if (testUserIds.length > 0) {
    await prisma.loginAttempt.deleteMany({
      where: {
        OR: [
          { userId: { in: testUserIds } },
          { emailAttempted: { endsWith: `@${TEST_DOMAIN}` } },
        ],
      },
    });
    await prisma.auditLog.deleteMany({
      where: {
        OR: [
          { actorId: { in: testUserIds } },
          { entityId: { in: testUserIds } },
        ],
      },
    });
    await prisma.user.deleteMany({ where: { id: { in: testUserIds } } });
  }
  const remainingTestUsers = await prisma.user.count({
    where: { email: { endsWith: `@${TEST_DOMAIN}` } },
  });
  record('Usuarios de prueba eliminados de Neon', remainingTestUsers === 0, `restantes=${remainingTestUsers}`);
}

main()
  .catch((error) => {
    console.error('ERROR NO CONTROLADO:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    const failed = results.filter((item) => !item.ok);
    console.log('');
    console.log(`RESUMEN: ${results.length - failed.length}/${results.length} pruebas correctas`);
    if (failed.length > 0) {
      console.log('FALLIDAS:');
      for (const item of failed) {
        console.log(` - ${item.name}`);
      }
      process.exitCode = 1;
    }
  });

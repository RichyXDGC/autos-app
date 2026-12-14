/*
 * Prueba integral del módulo de vehículos contra la API en ejecución y Neon.
 * Uso: node scripts/vehicles-smoke-test.mjs
 *
 * Cubre marcas, modelos, vehículos, permisos, catálogo público, auditoría e
 * imágenes (Cloudinary). Crea datos con el prefijo "Marca Test"/"Modelo Test"
 * y usuarios @autostest.dev; al final elimina todo lo generado. Los vehículos
 * de prueba no tienen historial comercial, por lo que su limpieza puede ser
 * física sin afectar datos reales. No imprime secretos ni tokens.
 */
import { existsSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
import { argon2id, hash as argonHash } from 'argon2';
import { PrismaClient } from '@prisma/client';

const BASE_URL = process.env.VEHICLES_TEST_BASE_URL ?? 'http://localhost:3000/api';
const TEST_DOMAIN = 'autostest.dev';
const STAMP = Date.now();
const RUN_ID = `veh-${STAMP}`;
const BRAND_NAME = `Marca Test ${STAMP}`;
const MODEL_NAME = `Modelo Test ${STAMP}`;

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
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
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
const created = {
  brands: [],
  models: [],
  vehicles: [],
  users: [],
};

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

/** Obtiene un CAPTCHA y extrae el código del SVG para pruebas automatizadas. */
async function fetchCaptcha() {
  const response = await fetch(`${BASE_URL}/auth/captcha`);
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

async function request(path, { method = 'GET', body, token, formData } = {}) {
  const headers = {};
  let payload = body;
  if (CAPTCHA_ENDPOINTS.has(path) && method !== 'GET') {
    payload = { ...(body ?? {}), ...(await fetchCaptcha()) };
  }
  if (payload !== undefined) {
    headers['content-type'] = 'application/json';
  }
  if (token) {
    headers.authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: formData ?? (payload === undefined ? undefined : JSON.stringify(payload)),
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
  return { status: response.status, data };
}

function emailFor(prefix) {
  return `${prefix}.${RUN_ID}@${TEST_DOMAIN}`;
}

const PASSWORD = 'Vehiculos#Seguro2026';

async function createUserWithRole({ email, firstName, roleName }) {
  const role = await prisma.role.findUnique({ where: { name: roleName } });
  if (!role) {
    throw new Error(`Rol ${roleName} no encontrado; la API debe haberlo sembrado`);
  }
  const passwordHash = await argonHash(PASSWORD, {
    type: argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      firstName,
      lastName: 'Vehículos',
      status: 'ACTIVE',
      roles: { create: { roleId: role.id } },
    },
  });
  created.users.push(user.id);
  return user;
}

async function login(email) {
  const response = await request('/auth/login', { method: 'POST', body: { email, password: PASSWORD } });
  if (response.status !== 200 && response.status !== 201) {
    throw new Error(`Login falló para ${email}: status=${response.status}`);
  }
  return response.data?.accessToken ?? response.data?.access_token ?? null;
}

function makeVin(seed) {
  // 17 caracteres alfanuméricos sin I, O ni Q (alfabeto VIN).
  const alphabet = 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789';
  let vin = '';
  for (let index = 0; index < 17; index += 1) {
    vin += alphabet[(seed + index * 7) % alphabet.length];
  }
  return vin;
}

function fakePngBuffer() {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([signature, randomBytes(64)]);
}

function cloudinaryConfigured() {
  return Boolean(
    (process.env.CLOUDINARY_CLOUD_NAME ?? '').trim() &&
      (process.env.CLOUDINARY_API_KEY ?? '').trim() &&
      (process.env.CLOUDINARY_API_SECRET ?? '').trim(),
  );
}

async function cleanupPreviouslyFailedRuns() {
  const brands = await prisma.brand.findMany({
    where: { name: { startsWith: 'Marca Test ' } },
    select: { id: true },
  });
  const brandIds = brands.map((brand) => brand.id);
  if (brandIds.length === 0) {
    return;
  }
  const models = await prisma.vehicleModel.findMany({
    where: { brandId: { in: brandIds } },
    select: { id: true },
  });
  const modelIds = models.map((model) => model.id);
  if (modelIds.length > 0) {
    await prisma.vehicle.deleteMany({ where: { modelId: { in: modelIds } } });
    await prisma.vehicleModel.deleteMany({ where: { id: { in: modelIds } } });
  }
  await prisma.brand.deleteMany({ where: { id: { in: brandIds } } });
}

async function main() {
  console.log(`API: ${BASE_URL}`);
  console.log(`Ejecución: ${RUN_ID}`);

  // ---------------------------------------------------------------- Preparación
  const previousUsers = await prisma.user.findMany({
    where: { email: { endsWith: `@${TEST_DOMAIN}` } },
    select: { id: true },
  });
  if (previousUsers.length > 0) {
    await prisma.auditLog.deleteMany({
      where: { actorId: { in: previousUsers.map((user) => user.id) } },
    });
    await prisma.user.deleteMany({ where: { id: { in: previousUsers.map((user) => user.id) } } });
  }
  await cleanupPreviouslyFailedRuns();

  const admin = await createUserWithRole({
    email: emailFor('admin'),
    firstName: 'Admin',
    roleName: 'Administrador',
  });
  const seller = await createUserWithRole({
    email: emailFor('vendedor'),
    firstName: 'Vendedor',
    roleName: 'Vendedor',
  });
  const client = await createUserWithRole({
    email: emailFor('cliente'),
    firstName: 'Cliente',
    roleName: 'Cliente',
  });

  const adminToken = await login(admin.email);
  const sellerToken = await login(seller.email);
  const clientToken = await login(client.email);
  record(
    'Login de Admin, Vendedor y Cliente',
    Boolean(adminToken && sellerToken && clientToken),
  );

  // ---------------------------------------------------------------- Marcas
  let response = await request('/brands', {
    method: 'POST',
    token: adminToken,
    body: { name: BRAND_NAME, description: 'Marca creada por la prueba automática', isActive: true },
  });
  record('Admin crea marca (201)', response.status === 201 && Boolean(response.data?.id), `status=${response.status}`);
  const brandId = response.data?.id;
  if (brandId) {
    created.brands.push(brandId);
  }

  response = await request('/brands', {
    method: 'POST',
    token: adminToken,
    body: { name: BRAND_NAME },
  });
  record('Marca duplicada rechazada (409)', response.status === 409, `status=${response.status}`);

  response = await request('/brands', {
    method: 'POST',
    token: sellerToken,
    body: { name: `Marca Vendedor ${STAMP}` },
  });
  record('Vendedor no puede crear marcas (403)', response.status === 403, `status=${response.status}`);

  response = await request('/brands', { token: sellerToken });
  record(
    'Vendedor puede listar marcas (200)',
    response.status === 200 && Array.isArray(response.data?.items),
    `status=${response.status}`,
  );

  // ---------------------------------------------------------------- Modelos
  response = await request('/vehicle-models', {
    method: 'POST',
    token: adminToken,
    body: { brandId, name: MODEL_NAME },
  });
  record('Admin crea modelo (201)', response.status === 201 && Boolean(response.data?.id), `status=${response.status}`);
  const modelId = response.data?.id;
  if (modelId) {
    created.models.push(modelId);
  }

  response = await request('/vehicle-models', {
    method: 'POST',
    token: adminToken,
    body: { brandId, name: MODEL_NAME },
  });
  record('Modelo duplicado en la marca rechazado (409)', response.status === 409, `status=${response.status}`);

  response = await request('/vehicle-models', {
    method: 'POST',
    token: adminToken,
    body: { brandId: randomUUID(), name: `Modelo Huérfano ${STAMP}` },
  });
  record('Modelo con marca inexistente rechazado (400)', response.status === 400, `status=${response.status}`);

  response = await request(`/vehicle-models?brandId=${brandId}`, { token: sellerToken });
  record(
    'Filtro de modelos por marca (200)',
    response.status === 200 && (response.data?.items ?? []).some((model) => model.id === modelId),
    `status=${response.status}`,
  );

  // ---------------------------------------------------------------- Vehículo
  const vin = makeVin(STAMP % 20);
  const baseVehicle = {
    modelId,
    year: 2021,
    price: 150000,
    purchasePrice: 120000,
    mileageKm: 45000,
    condition: 'USED',
    bodyType: 'SUV',
    fuelType: 'GASOLINE',
    transmission: 'AUTOMATIC',
    color: 'Blanco',
    doors: 5,
    seats: 5,
    engineDisplacementCc: 2000,
    powerHp: 180,
    vin,
    description: `Vehículo de prueba ${RUN_ID} con aire acondicionado`,
    status: 'AVAILABLE',
    featured: true,
  };

  response = await request('/vehicles', { method: 'POST', token: sellerToken, body: baseVehicle });
  record(
    'Vendedor registra vehículo (201)',
    response.status === 201 && Boolean(response.data?.id),
    `status=${response.status}`,
  );
  const vehicleId = response.data?.id;
  if (vehicleId) {
    created.vehicles.push(vehicleId);
  }
  record(
    'Vehículo guarda precio de compra y moneda BOB',
    Number(response.data?.purchasePrice) === 120000 && response.data?.currency === 'BOB',
    `purchasePrice=${response.data?.purchasePrice} currency=${response.data?.currency}`,
  );

  // Datos inválidos
  const invalidCases = [
    ['precio <= 0', { ...baseVehicle, vin: null, price: 0 }, 400],
    ['kilometraje negativo', { ...baseVehicle, vin: null, mileageKm: -5 }, 400],
    ['año fuera de rango', { ...baseVehicle, vin: null, year: 1800 }, 400],
    ['VIN con letras prohibidas', { ...baseVehicle, vin: '1HGCM82633A12345I' }, 400],
    ['modelo inexistente', { ...baseVehicle, vin: null, modelId: randomUUID() }, 400],
  ];
  for (const [label, payload, expected] of invalidCases) {
    const invalid = await request('/vehicles', { method: 'POST', token: sellerToken, body: payload });
    record(`Vehículo inválido: ${label} (${expected})`, invalid.status === expected, `status=${invalid.status}`);
  }

  response = await request('/vehicles', { method: 'POST', token: sellerToken, body: baseVehicle });
  record('VIN duplicado rechazado (409)', response.status === 409, `status=${response.status}`);

  // Consulta
  response = await request(`/vehicles/${vehicleId}`, { token: adminToken });
  record(
    'Admin consulta el vehículo por id (200)',
    response.status === 200 && response.data?.id === vehicleId,
    `status=${response.status}`,
  );

  response = await request(`/vehicles/${vehicleId}`, { token: sellerToken });
  record('Vendedor consulta el vehículo (200)', response.status === 200, `status=${response.status}`);

  // Catálogo público
  response = await request(`/catalog/vehicles?search=${encodeURIComponent(RUN_ID)}`);
  record(
    'Catálogo público busca por texto (200)',
    response.status === 200 && (response.data?.items ?? []).some((item) => item.id === vehicleId),
    `status=${response.status}`,
  );

  response = await request(
    `/catalog/vehicles?brandId=${brandId}&minPrice=100000&maxPrice=200000`,
  );
  record(
    'Catálogo público filtra por marca y precio (200)',
    response.status === 200 && (response.data?.items ?? []).some((item) => item.id === vehicleId),
    `status=${response.status}`,
  );

  response = await request(`/catalog/vehicles/${response.data?.items?.[0]?.id ?? vehicleId}`);
  record('Catálogo público consulta detalle (200)', response.status === 200, `status=${response.status}`);

  // Segundo vehículo para ordenar por precio
  const secondVin = makeVin((STAMP + 9) % 40);
  const secondVehicle = await request('/vehicles', {
    method: 'POST',
    token: adminToken,
    body: { ...baseVehicle, vin: secondVin, price: 90000, status: 'AVAILABLE' },
  });
  if (secondVehicle.data?.id) {
    created.vehicles.push(secondVehicle.data.id);
  }
  response = await request(`/catalog/vehicles?brandId=${brandId}&sort=price_asc&pageSize=50`);
  const prices = (response.data?.items ?? []).map((item) => Number(item.price));
  const sortedOk = prices.every((price, index) => index === 0 || prices[index - 1] <= price);
  record(
    'Catálogo ordena por precio ascendente (200)',
    response.status === 200 && prices.length >= 2 && sortedOk,
    `status=${response.status} precios=${prices.slice(0, 5).join(',')}`,
  );

  // Edición + auditoría
  response = await request(`/vehicles/${vehicleId}`, {
    method: 'PATCH',
    token: sellerToken,
    body: { price: 165000, mileageKm: 46000, status: 'AVAILABLE' },
  });
  record(
    'Vendedor edita el vehículo (200)',
    response.status === 200 && Number(response.data?.price) === 165000 && response.data?.mileageKm === 46000,
    `status=${response.status}`,
  );
  const audit = await prisma.auditLog.findFirst({
    where: { entityType: 'Vehicle', entityId: vehicleId, action: 'VEHICLE_UPDATED' },
    orderBy: { createdAt: 'desc' },
  });
  record('Edición registrada en AuditLog', Boolean(audit), `auditId=${audit?.id ?? 'null'}`);

  // Permisos de Cliente
  response = await request('/vehicles', { token: clientToken });
  record('Cliente no accede a la lista administrativa (403)', response.status === 403, `status=${response.status}`);

  response = await request('/vehicles', { method: 'POST', token: clientToken, body: baseVehicle });
  record('Cliente no puede registrar vehículos (403)', response.status === 403, `status=${response.status}`);

  response = await request('/catalog/vehicles');
  record('Cliente accede al catálogo público (200)', response.status === 200, `status=${response.status}`);

  // Eliminación y restauración
  response = await request(`/vehicles/${vehicleId}`, { method: 'DELETE', token: sellerToken });
  record('Vendedor no puede eliminar vehículos (403)', response.status === 403, `status=${response.status}`);

  response = await request(`/vehicles/${vehicleId}`, { method: 'DELETE', token: adminToken });
  record('Admin elimina lógicamente el vehículo (200)', response.status === 200, `status=${response.status}`);

  const deletedRow = await prisma.vehicle.findUnique({ where: { id: vehicleId } });
  record('Eliminación es lógica: fila y deletedAt presentes', Boolean(deletedRow?.deletedAt), `deletedAt=${deletedRow?.deletedAt ?? 'null'}`);

  response = await request(`/catalog/vehicles/${vehicleId}`);
  record('Vehículo eliminado no aparece en catálogo (404)', response.status === 404, `status=${response.status}`);

  response = await request('/vehicles?includeDeleted=true&pageSize=100', { token: adminToken });
  record(
    'Admin lista eliminados con includeDeleted (200)',
    response.status === 200 && (response.data?.items ?? []).some((item) => item.id === vehicleId),
    `status=${response.status}`,
  );

  response = await request(`/vehicles/${vehicleId}/restore`, { method: 'POST', token: adminToken });
  record('Admin restaura el vehículo (200)', response.status === 200, `status=${response.status}`);

  response = await request(`/catalog/vehicles/${vehicleId}`);
  record('Vehículo restaurado vuelve al catálogo (200)', response.status === 200, `status=${response.status}`);

  // ---------------------------------------------------------------- Imágenes
  response = await request(`/vehicles/${vehicleId}/images`, { token: sellerToken });
  record(
    'Listado de imágenes del vehículo (200)',
    response.status === 200 && Array.isArray(response.data),
    `status=${response.status}`,
  );

  const emptyForm = new FormData();
  emptyForm.append('altText', 'Sin archivo');
  response = await request(`/vehicles/${vehicleId}/images`, {
    method: 'POST',
    token: sellerToken,
    formData: emptyForm,
  });
  record('Subida sin archivo rechazada (400)', response.status === 400, `status=${response.status}`);

  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(fakePngBuffer())], { type: 'image/png' }), 'test.png');
  form.append('altText', 'Imagen de prueba');
  response = await request(`/vehicles/${vehicleId}/images`, {
    method: 'POST',
    token: sellerToken,
    formData: form,
  });

  const provider = cloudinaryConfigured() ? 'Cloudinary' : 'almacenamiento local';
  record(
    `Subida de imagen con ${provider} aceptada (201)`,
    response.status === 201,
    `status=${response.status}`,
  );

  const uploadedImage = response.data;
  record(
    'La imagen devuelve una URL de almacenamiento',
    typeof uploadedImage?.url === 'string' && uploadedImage.url.length > 0,
    `url=${uploadedImage?.url ?? 'null'}`,
  );

  const isLocal = typeof uploadedImage?.url === 'string' && uploadedImage.url.startsWith('/api/uploads/');
  const localPath = isLocal
    ? join('apps', 'api', 'uploads', 'vehicles', basename(uploadedImage.url))
    : null;

  if (isLocal) {
    record('El archivo local existe en el servidor', existsSync(localPath), localPath);
    const served = await fetch(`${new URL(BASE_URL).origin}${uploadedImage.url}`);
    record(
      'La imagen local se sirve por HTTP (200)',
      served.status === 200,
      `status=${served.status}`,
    );
  }

  response = await request(`/vehicles/${vehicleId}/images`, { token: sellerToken });
  record(
    'La imagen persiste al volver a consultar',
    Array.isArray(response.data) && response.data.some((image) => image.id === uploadedImage?.id),
    `total=${response.data?.length ?? 0}`,
  );

  const removeImage = await request(`/vehicles/${vehicleId}/images/${uploadedImage.id}`, {
    method: 'DELETE',
    token: adminToken,
  });
  record('Imagen eliminada del vehículo (200)', removeImage.status === 200, `status=${removeImage.status}`);

  if (isLocal) {
    record('El archivo local se eliminó del servidor', !existsSync(localPath), localPath);
  }

  // ---------------------------------------------------------------- Limpieza
  const auditIds = [...created.brands, ...created.models, ...created.vehicles];
  if (auditIds.length > 0) {
    await prisma.auditLog.deleteMany({ where: { entityId: { in: auditIds } } });
  }
  if (created.users.length > 0) {
    await prisma.auditLog.deleteMany({ where: { actorId: { in: created.users } } });
    await prisma.loginAttempt.deleteMany({ where: { userId: { in: created.users } } });
    await prisma.user.deleteMany({ where: { id: { in: created.users } } });
  }
  if (created.vehicles.length > 0) {
    await prisma.vehicle.deleteMany({ where: { id: { in: created.vehicles } } });
  }
  if (created.models.length > 0) {
    await prisma.vehicleModel.deleteMany({ where: { id: { in: created.models } } });
  }
  if (created.brands.length > 0) {
    await prisma.brand.deleteMany({ where: { id: { in: created.brands } } });
  }

  const remainingUsers = await prisma.user.count({
    where: { email: { endsWith: `@${TEST_DOMAIN}` } },
  });
  const remainingVehicles = await prisma.vehicle.count({
    where: { description: { contains: RUN_ID } },
  });
  record(
    'Datos de prueba eliminados de Neon',
    remainingUsers === 0 && remainingVehicles === 0,
    `usuarios=${remainingUsers} vehiculos=${remainingVehicles}`,
  );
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

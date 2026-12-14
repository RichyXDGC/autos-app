/*
 * Carga inicial e idempotente del catálogo de demostración.
 * Uso: npm run seed:vehicles
 *
 * - No borra datos existentes: crea o actualiza por clave natural (slug).
 * - Los vehículos quedan marcados como demostración en la descripción y en el
 *   slug (`-demo`). No se inventan propietarios, teléfonos ni ubicaciones.
 * - Las fotografías se sirven desde apps/web/public/images/vehicles.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PrismaClient } from '@prisma/client';

const DEMO_MARKER = 'Dato de demostración. ';
const PUBLISHED_AT = new Date('2026-12-01T12:00:00.000Z');
const IMAGE_DIR = join(process.cwd(), 'apps', 'web', 'public', 'images', 'vehicles');

const VEHICLES = [
  {
    brand: 'Toyota',
    model: 'Corolla',
    year: 2022,
    price: 165000,
    bodyType: 'SEDAN',
    fuelType: 'GASOLINE',
    transmission: 'CVT',
    mileageKm: 28000,
    color: 'Blanco',
    image: 'toyota-corolla.jpg',
    featured: true,
    description: 'Sedán compacto y confiable, con bajo consumo y mantenimiento sencillo.',
  },
  {
    brand: 'Toyota',
    model: 'Camry',
    year: 2022,
    price: 245000,
    bodyType: 'SEDAN',
    fuelType: 'GASOLINE',
    transmission: 'AUTOMATIC',
    mileageKm: 22000,
    color: 'Gris',
    image: 'toyota-camry.jpg',
    description: 'Sedán mediano con acabados premium, suspensión cómoda y amplio equipamiento.',
  },
  {
    brand: 'Toyota',
    model: 'Hilux',
    year: 2021,
    price: 285000,
    bodyType: 'PICKUP',
    fuelType: 'DIESEL',
    transmission: 'MANUAL',
    mileageKm: 41000,
    color: 'Plata',
    image: 'toyota-hilux.jpg',
    featured: true,
    description: 'Pickup de trabajo resistente, con tracción 4x4 y buena capacidad de carga.',
  },
  {
    brand: 'Toyota',
    model: 'RAV4',
    year: 2022,
    price: 260000,
    bodyType: 'SUV',
    fuelType: 'HYBRID',
    transmission: 'CVT',
    mileageKm: 19500,
    color: 'Blanco',
    image: 'toyota-rav4.jpg',
    featured: true,
    description: 'SUV híbrida con buen espacio interior, seguridad y consumo eficiente.',
  },
  {
    brand: 'Toyota',
    model: 'Yaris',
    year: 2021,
    price: 120000,
    bodyType: 'HATCHBACK',
    fuelType: 'GASOLINE',
    transmission: 'CVT',
    mileageKm: 26000,
    color: 'Gris',
    image: 'toyota-yaris.jpg',
    description: 'Hatchback urbano ágil, económico y fácil de estacionar.',
  },
  {
    brand: 'Nissan',
    model: 'Versa',
    year: 2021,
    price: 115000,
    bodyType: 'SEDAN',
    fuelType: 'GASOLINE',
    transmission: 'CVT',
    mileageKm: 31000,
    color: 'Blanco',
    image: 'nissan-versa.jpg',
    description: 'Sedán accesible con amplio maletero y rendimiento equilibrado.',
  },
  {
    brand: 'Nissan',
    model: 'Frontier',
    year: 2022,
    price: 275000,
    bodyType: 'PICKUP',
    fuelType: 'DIESEL',
    transmission: 'AUTOMATIC',
    mileageKm: 34500,
    color: 'Gris',
    image: 'nissan-frontier.jpg',
    description: 'Pickup mediana robusta, pensada para trabajo y aventura.',
  },
  {
    brand: 'Nissan',
    model: 'Kicks',
    year: 2022,
    price: 155000,
    bodyType: 'SUV',
    fuelType: 'GASOLINE',
    transmission: 'CVT',
    mileageKm: 18000,
    color: 'Blanco',
    image: 'nissan-kicks.jpg',
    description: 'SUV compacta con buen despeje, tecnología y consumo contenido.',
  },
  {
    brand: 'Suzuki',
    model: 'Swift',
    year: 2021,
    price: 105000,
    bodyType: 'HATCHBACK',
    fuelType: 'GASOLINE',
    transmission: 'CVT',
    mileageKm: 24000,
    color: 'Azul',
    image: 'suzuki-swift.jpg',
    description: 'Hatchback liviano y eficiente, ideal para la ciudad.',
  },
  {
    brand: 'Suzuki',
    model: 'Vitara',
    year: 2022,
    price: 175000,
    bodyType: 'SUV',
    fuelType: 'GASOLINE',
    transmission: 'AUTOMATIC',
    mileageKm: 21000,
    color: 'Blanco',
    image: 'suzuki-vitara.jpg',
    description: 'SUV compacta con posición de manejo elevada y buen equipamiento.',
  },
  {
    brand: 'Hyundai',
    model: 'Accent',
    year: 2021,
    price: 120000,
    bodyType: 'SEDAN',
    fuelType: 'GASOLINE',
    transmission: 'MANUAL',
    mileageKm: 33000,
    color: 'Gris',
    image: 'hyundai-accent.jpg',
    description: 'Sedán práctico con bajo costo de mantenimiento y buena garantía de fábrica.',
  },
  {
    brand: 'Hyundai',
    model: 'Tucson',
    year: 2022,
    price: 235000,
    bodyType: 'SUV',
    fuelType: 'GASOLINE',
    transmission: 'AUTOMATIC',
    mileageKm: 17000,
    color: 'Rojo',
    image: 'hyundai-tucson.jpg',
    featured: true,
    description: 'SUV familiar con diseño moderno, amplitud y asistencias de conducción.',
  },
  {
    brand: 'Kia',
    model: 'Rio',
    year: 2020,
    price: 110000,
    bodyType: 'SEDAN',
    fuelType: 'GASOLINE',
    transmission: 'MANUAL',
    mileageKm: 39000,
    color: 'Blanco',
    image: 'kia-rio.jpg',
    description: 'Sedán compacto económico, con interior funcional y buen rendimiento.',
  },
  {
    brand: 'Kia',
    model: 'Sportage',
    year: 2023,
    price: 245000,
    bodyType: 'SUV',
    fuelType: 'GASOLINE',
    transmission: 'AUTOMATIC',
    mileageKm: 12000,
    color: 'Blanco',
    image: 'kia-sportage.jpg',
    featured: true,
    description: 'SUV de nueva generación con amplio espacio y equipamiento tecnológico.',
  },
  {
    brand: 'Honda',
    model: 'Civic',
    year: 2021,
    price: 195000,
    bodyType: 'SEDAN',
    fuelType: 'GASOLINE',
    transmission: 'CVT',
    mileageKm: 27500,
    color: 'Azul',
    image: 'honda-civic.jpg',
    description: 'Sedán deportivo con manejo preciso, motor eficiente y buena terminación.',
  },
  {
    brand: 'Honda',
    model: 'CR-V',
    year: 2022,
    price: 255000,
    bodyType: 'SUV',
    fuelType: 'GASOLINE',
    transmission: 'CVT',
    mileageKm: 20000,
    color: 'Azul',
    image: 'honda-crv.jpg',
    description: 'SUV cómoda y espaciosa, reconocida por su confiabilidad.',
  },
  {
    brand: 'Mazda',
    model: 'Mazda 3',
    year: 2021,
    price: 185000,
    bodyType: 'SEDAN',
    fuelType: 'GASOLINE',
    transmission: 'AUTOMATIC',
    mileageKm: 23000,
    color: 'Blanco',
    image: 'mazda-3.jpg',
    description: 'Sedán con diseño cuidado, manejo ágil e interior de calidad.',
  },
  {
    brand: 'Mazda',
    model: 'CX-5',
    year: 2022,
    price: 245000,
    bodyType: 'SUV',
    fuelType: 'GASOLINE',
    transmission: 'AUTOMATIC',
    mileageKm: 16500,
    color: 'Gris',
    image: 'mazda-cx-5.jpg',
    description: 'SUV con acabados premium, buen aislamiento y comportamiento dinámico.',
  },
  {
    brand: 'Chevrolet',
    model: 'Onix',
    year: 2021,
    price: 125000,
    bodyType: 'SEDAN',
    fuelType: 'GASOLINE',
    transmission: 'AUTOMATIC',
    mileageKm: 30000,
    color: 'Azul',
    image: 'chevrolet-onix.jpg',
    description: 'Sedán moderno con conectividad y consumo eficiente.',
  },
  {
    brand: 'Chevrolet',
    model: 'Tracker',
    year: 2022,
    price: 185000,
    bodyType: 'SUV',
    fuelType: 'GASOLINE',
    transmission: 'AUTOMATIC',
    mileageKm: 19000,
    color: 'Blanco',
    image: 'chevrolet-tracker.jpg',
    description: 'SUV compacta con buena dotación de seguridad y espacio interior.',
  },
  {
    brand: 'Ford',
    model: 'Ranger',
    year: 2022,
    price: 295000,
    bodyType: 'PICKUP',
    fuelType: 'DIESEL',
    transmission: 'AUTOMATIC',
    mileageKm: 36000,
    color: 'Azul',
    image: 'ford-ranger.jpg',
    description: 'Pickup versátil con capacidad de carga y equipamiento para trabajo.',
  },
  {
    brand: 'Ford',
    model: 'EcoSport',
    year: 2020,
    price: 145000,
    bodyType: 'SUV',
    fuelType: 'GASOLINE',
    transmission: 'MANUAL',
    mileageKm: 44000,
    color: 'Blanco',
    image: 'ford-ecosport.jpg',
    description: 'SUV urbana compacta, con buen despeje y mantenimiento accesible.',
  },
  {
    brand: 'Ford',
    model: 'F-150',
    year: 2021,
    price: 365000,
    bodyType: 'PICKUP',
    fuelType: 'GASOLINE',
    transmission: 'AUTOMATIC',
    mileageKm: 38000,
    color: 'Azul',
    image: 'ford-f-150.jpg',
    featured: true,
    description: 'Pickup full size con gran capacidad de arrastre y confort de marcha.',
  },
  {
    brand: 'Volkswagen',
    model: 'Gol',
    year: 2020,
    price: 85000,
    bodyType: 'HATCHBACK',
    fuelType: 'GASOLINE',
    transmission: 'MANUAL',
    mileageKm: 42000,
    color: 'Gris',
    image: 'volkswagen-gol.jpg',
    description: 'Hatchback económico y práctico para el uso diario.',
  },
  {
    brand: 'Volkswagen',
    model: 'T-Cross',
    year: 2022,
    price: 175000,
    bodyType: 'SUV',
    fuelType: 'GASOLINE',
    transmission: 'AUTOMATIC',
    mileageKm: 14000,
    color: 'Negro',
    image: 'volkswagen-t-cross.jpg',
    description: 'SUV compacta con posición elevada, buen espacio y manejo sencillo.',
  },
  {
    brand: 'Tesla',
    model: 'Model 3',
    year: 2023,
    price: 385000,
    bodyType: 'SEDAN',
    fuelType: 'ELECTRIC',
    transmission: 'AUTOMATIC',
    mileageKm: 9000,
    color: 'Blanco',
    image: 'tesla-model-3.jpg',
    featured: true,
    description: 'Sedán eléctrico con gran autonomía, aceleración inmediata y software integrado.',
  },
  {
    brand: 'Mercedes-Benz',
    model: 'GLC',
    year: 2021,
    price: 395000,
    bodyType: 'SUV',
    fuelType: 'GASOLINE',
    transmission: 'AUTOMATIC',
    mileageKm: 25000,
    color: 'Blanco',
    image: 'mercedes-glc.jpg',
    description: 'SUV premium con interior refinado, tracción integral y alto confort.',
  },
];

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

function slugify(value) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

loadEnv();

function createClient() {
  const raw = process.env.DATABASE_URL;
  if (!raw) {
    throw new Error('DATABASE_URL no está definida');
  }
  const url = new URL(raw);
  if (!url.searchParams.has('connect_timeout')) {
    url.searchParams.set('connect_timeout', '20');
  }
  return new PrismaClient({ datasources: { db: { url: url.toString() } } });
}

const prisma = createClient();

async function upsertBrand(name) {
  const slug = slugify(name);
  const existing = await prisma.brand.findFirst({ where: { OR: [{ slug }, { name }] } });
  if (existing) {
    if (existing.isActive && existing.deletedAt === null) {
      return existing;
    }
    return prisma.brand.update({
      where: { id: existing.id },
      data: { isActive: true, deletedAt: null },
    });
  }
  return prisma.brand.create({ data: { name, slug } });
}

async function upsertModel(brandId, name) {
  const slug = slugify(name);
  const existing = await prisma.vehicleModel.findFirst({
    where: { brandId, OR: [{ slug }, { name }] },
  });
  if (existing) {
    if (existing.isActive && existing.deletedAt === null) {
      return existing;
    }
    return prisma.vehicleModel.update({
      where: { id: existing.id },
      data: { isActive: true, deletedAt: null },
    });
  }
  return prisma.vehicleModel.create({ data: { brandId, name, slug } });
}

async function main() {
  const missing = VEHICLES.filter(
    (item) => !existsSync(join(IMAGE_DIR, item.image)),
  ).map((item) => item.image);
  if (missing.length > 0) {
    throw new Error(`Faltan fotografías locales: ${missing.join(', ')}`);
  }

  const brandIds = new Set();
  const modelIds = new Set();
  let vehicleCount = 0;
  let imageCount = 0;

  for (const item of VEHICLES) {
    const brand = await upsertBrand(item.brand);
    const model = await upsertModel(brand.id, item.model);
    brandIds.add(brand.id);
    modelIds.add(model.id);

    const slug = `${slugify(item.brand)}-${slugify(item.model)}-${item.year}-demo`;
    const data = {
      modelId: model.id,
      year: item.year,
      price: item.price,
      currency: 'BOB',
      mileageKm: item.mileageKm,
      condition: item.condition ?? 'USED',
      bodyType: item.bodyType,
      fuelType: item.fuelType,
      transmission: item.transmission,
      color: item.color,
      description: `${DEMO_MARKER}${item.description}`,
      status: 'AVAILABLE',
      featured: Boolean(item.featured),
      publishedAt: PUBLISHED_AT,
      deletedAt: null,
    };

    const vehicle = await prisma.vehicle.upsert({
      where: { slug },
      update: data,
      create: { ...data, slug },
    });
    vehicleCount += 1;

    // Garantiza una única imagen principal para los vehículos de demostración.
    await prisma.vehicleImage.updateMany({
      where: { vehicleId: vehicle.id, isPrimary: true, sortOrder: { not: 0 } },
      data: { isPrimary: false },
    });

    const url = `/images/vehicles/${item.image}`;
    const altText = `${item.brand} ${item.model} ${item.year}`;
    await prisma.vehicleImage.upsert({
      where: { vehicleId_sortOrder: { vehicleId: vehicle.id, sortOrder: 0 } },
      update: { url, altText, isPrimary: true },
      create: { vehicleId: vehicle.id, url, altText, sortOrder: 0, isPrimary: true },
    });
    imageCount += 1;
  }

  const totals = {
    brands: await prisma.brand.count({ where: { deletedAt: null } }),
    models: await prisma.vehicleModel.count({ where: { deletedAt: null } }),
    vehicles: await prisma.vehicle.count({ where: { deletedAt: null } }),
    images: await prisma.vehicleImage.count(),
  };

  console.log(`Catálogo de demostración cargado: ${vehicleCount} vehículos, ${imageCount} imágenes.`);
  console.log(`Marcas usadas: ${brandIds.size}; modelos usados: ${modelIds.size}.`);
  console.log(
    `Totales en la base: brands=${totals.brands} models=${totals.models} vehicles=${totals.vehicles} images=${totals.images}`,
  );
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

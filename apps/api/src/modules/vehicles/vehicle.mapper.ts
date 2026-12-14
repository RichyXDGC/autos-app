import { Prisma } from '@prisma/client';

export const vehicleInclude = Prisma.validator<Prisma.VehicleInclude>()({
  model: { include: { brand: true } },
  images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }] },
});

export type VehicleWithRelations = Prisma.VehicleGetPayload<{
  include: typeof vehicleInclude;
}>;

type BrandRecord = VehicleWithRelations['model']['brand'];
type ModelRecord = VehicleWithRelations['model'];
type ImageRecord = VehicleWithRelations['images'][number];

export function mapBrand(brand: BrandRecord) {
  return {
    id: brand.id,
    name: brand.name,
    slug: brand.slug,
    logoUrl: brand.logoUrl,
    description: brand.description,
    isActive: brand.isActive,
    createdAt: brand.createdAt,
    updatedAt: brand.updatedAt,
    deletedAt: brand.deletedAt,
  };
}

export function mapModel(model: ModelRecord & { brand?: BrandRecord }) {
  return {
    id: model.id,
    name: model.name,
    slug: model.slug,
    description: model.description,
    isActive: model.isActive,
    brandId: model.brandId,
    createdAt: model.createdAt,
    updatedAt: model.updatedAt,
    deletedAt: model.deletedAt,
    brand: model.brand ? mapBrand(model.brand) : undefined,
  };
}

export function mapImage(image: ImageRecord) {
  return {
    id: image.id,
    url: image.url,
    altText: image.altText,
    sortOrder: image.sortOrder,
    isPrimary: image.isPrimary,
    createdAt: image.createdAt,
  };
}

/** Vista administrativa: incluye costes internos, VIN y borrado lógico. */
export function mapAdminVehicle(vehicle: VehicleWithRelations) {
  const primarySource = vehicle.images.find((image) => image.isPrimary) ?? vehicle.images[0] ?? null;
  return {
    id: vehicle.id,
    slug: vehicle.slug,
    year: vehicle.year,
    price: vehicle.price.toString(),
    purchasePrice: vehicle.purchasePrice?.toString() ?? null,
    currency: vehicle.currency,
    mileageKm: vehicle.mileageKm,
    condition: vehicle.condition,
    bodyType: vehicle.bodyType,
    fuelType: vehicle.fuelType,
    transmission: vehicle.transmission,
    color: vehicle.color,
    doors: vehicle.doors,
    seats: vehicle.seats,
    engineDisplacementCc: vehicle.engineDisplacementCc,
    powerHp: vehicle.powerHp,
    vin: vehicle.vin,
    description: vehicle.description,
    status: vehicle.status,
    featured: vehicle.featured,
    viewCount: vehicle.viewCount,
    publishedAt: vehicle.publishedAt,
    createdById: vehicle.createdById,
    updatedById: vehicle.updatedById,
    createdAt: vehicle.createdAt,
    updatedAt: vehicle.updatedAt,
    deletedAt: vehicle.deletedAt,
    brand: mapBrand(vehicle.model.brand),
    model: mapModel(vehicle.model),
    images: vehicle.images.map(mapImage),
    primaryImage: primarySource ? mapImage(primarySource) : null,
  };
}

/**
 * Vista pública: oculta precio de compra, VIN, autores y borrado lógico.
 * `detailed` incluye la galería completa; el listado solo la imagen principal.
 */
export function mapPublicVehicle(vehicle: VehicleWithRelations, detailed = false) {
  const images = vehicle.images
    .filter((image) => Boolean(image.url))
    .map(mapImage);
  const primary = images.find((image) => image.isPrimary) ?? images[0] ?? null;

  return {
    id: vehicle.id,
    slug: vehicle.slug,
    year: vehicle.year,
    price: vehicle.price.toString(),
    currency: vehicle.currency,
    mileageKm: vehicle.mileageKm,
    condition: vehicle.condition,
    bodyType: vehicle.bodyType,
    fuelType: vehicle.fuelType,
    transmission: vehicle.transmission,
    color: vehicle.color,
    doors: vehicle.doors,
    seats: vehicle.seats,
    engineDisplacementCc: vehicle.engineDisplacementCc,
    powerHp: vehicle.powerHp,
    description: vehicle.description,
    status: vehicle.status,
    featured: vehicle.featured,
    viewCount: vehicle.viewCount,
    publishedAt: vehicle.publishedAt,
    createdAt: vehicle.createdAt,
    brand: mapBrand(vehicle.model.brand),
    model: {
      id: vehicle.model.id,
      name: vehicle.model.name,
      slug: vehicle.model.slug,
    },
    primaryImage: primary,
    images: detailed ? images : undefined,
  };
}

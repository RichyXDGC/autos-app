import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, VehicleStatus } from '@prisma/client';
import { RequestMeta } from '../../common/security/request-meta';
import { randomSuffix, slugify } from '../../common/utils/slug';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CloudinaryService, UploadedImage } from '../media/cloudinary.service';
import { LocalStorageService } from '../media/local-storage.service';
import { CreateVehicleDto, UpdateVehicleDto, VehicleQueryDto } from './dto/vehicle.dto';
import { CreateVehicleImageDto, UpdateVehicleImageDto } from './dto/vehicle-image.dto';
import {
  mapAdminVehicle,
  mapImage,
  mapPublicVehicle,
  vehicleInclude,
  VehicleWithRelations,
} from './vehicle.mapper';

const MAX_IMAGES_PER_VEHICLE = 12;
const DEFAULT_PAGE_SIZE = 20;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type UsableModel = Prisma.VehicleModelGetPayload<{ include: { brand: true } }>;

@Injectable()
export class VehiclesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly cloudinary: CloudinaryService,
    private readonly localStorage: LocalStorageService,
  ) {}

  // ------------------------------------------------------------------ Listados

  async list(query: VehicleQueryDto) {
    return this.queryVehicles(query, 'admin');
  }

  async publicList(query: VehicleQueryDto) {
    return this.queryVehicles(query, 'public');
  }

  async publicFilterOptions() {
    const [brands, priceRange, yearRange] = await Promise.all([
      this.prisma.brand.findMany({
        where: {
          deletedAt: null,
          isActive: true,
          models: {
            some: {
              deletedAt: null,
              isActive: true,
              vehicles: { some: { deletedAt: null, status: VehicleStatus.AVAILABLE } },
            },
          },
        },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, slug: true },
      }),
      this.prisma.vehicle.aggregate({
        where: { deletedAt: null, status: VehicleStatus.AVAILABLE },
        _min: { price: true },
        _max: { price: true },
      }),
      this.prisma.vehicle.aggregate({
        where: { deletedAt: null, status: VehicleStatus.AVAILABLE },
        _min: { year: true },
        _max: { year: true },
      }),
    ]);

    return {
      brands,
      priceRange: {
        min: priceRange._min.price?.toString() ?? null,
        max: priceRange._max.price?.toString() ?? null,
      },
      yearRange: {
        min: yearRange._min.year ?? null,
        max: yearRange._max.year ?? null,
      },
    };
  }

  // ------------------------------------------------------------------ Consultas

  async findOne(id: string) {
    const vehicle = await this.prisma.vehicle.findFirst({
      where: { id, deletedAt: null },
      include: vehicleInclude,
    });
    if (!vehicle) {
      throw new NotFoundException('Vehículo no encontrado');
    }
    return mapAdminVehicle(vehicle);
  }

  async publicFind(identifier: string) {
    const byIdentifier = UUID_PATTERN.test(identifier)
      ? { id: identifier }
      : { slug: identifier };

    const vehicle = await this.prisma.vehicle.findFirst({
      where: {
        ...byIdentifier,
        deletedAt: null,
        status: VehicleStatus.AVAILABLE,
        model: {
          deletedAt: null,
          isActive: true,
          brand: { deletedAt: null, isActive: true },
        },
      },
      include: vehicleInclude,
    });
    if (!vehicle) {
      throw new NotFoundException('Vehículo no encontrado');
    }

    // El contador de vistas es un efecto secundario no crítico.
    await this.prisma.vehicle
      .update({ where: { id: vehicle.id }, data: { viewCount: { increment: 1 } } })
      .catch(() => null);

    return mapPublicVehicle({ ...vehicle, viewCount: vehicle.viewCount + 1 }, true);
  }

  // ------------------------------------------------------------------ Escritura

  async create(dto: CreateVehicleDto, actorId: string, meta: RequestMeta) {
    const model = await this.findUsableModel(dto.modelId);
    const vin = dto.vin ? dto.vin : null;
    if (vin) {
      await this.assertVinAvailable(vin);
    }

    const status = dto.status ?? VehicleStatus.DRAFT;
    const slug = buildVehicleSlug(model.brand.name, model.name, dto.year);

    try {
      const vehicle = await this.prisma.vehicle.create({
        data: {
          modelId: model.id,
          slug,
          year: dto.year,
          price: dto.price,
          purchasePrice: dto.purchasePrice ?? null,
          currency: dto.currency ?? 'BOB',
          mileageKm: dto.mileageKm,
          condition: dto.condition ?? 'USED',
          bodyType: dto.bodyType,
          fuelType: dto.fuelType,
          transmission: dto.transmission,
          color: dto.color ?? null,
          doors: dto.doors ?? null,
          seats: dto.seats ?? null,
          engineDisplacementCc: dto.engineDisplacementCc ?? null,
          powerHp: dto.powerHp ?? null,
          vin,
          description: dto.description ?? null,
          status,
          featured: dto.featured ?? false,
          publishedAt: status === VehicleStatus.AVAILABLE ? new Date() : null,
          createdById: actorId,
          updatedById: actorId,
        },
        include: vehicleInclude,
      });

      await this.auditService.record({
        actorId,
        action: 'VEHICLE_CREATED',
        entityType: 'Vehicle',
        entityId: vehicle.id,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
        after: auditSnapshot(vehicle),
      });

      return mapAdminVehicle(vehicle);
    } catch (error) {
      throw mapWriteError(error, 'Ya existe un vehículo con ese VIN o slug');
    }
  }

  async update(id: string, dto: UpdateVehicleDto, actorId: string, meta: RequestMeta) {
    const current = await this.prisma.vehicle.findFirst({
      where: { id, deletedAt: null },
      include: vehicleInclude,
    });
    if (!current) {
      throw new NotFoundException('Vehículo no encontrado');
    }

    if (dto.modelId && dto.modelId !== current.modelId) {
      await this.findUsableModel(dto.modelId);
    }

    if (dto.vin) {
      await this.assertVinAvailable(dto.vin, id);
    }

    const data: Prisma.VehicleUncheckedUpdateInput = { updatedById: actorId };
    if (dto.modelId !== undefined) data.modelId = dto.modelId;
    if (dto.year !== undefined) data.year = dto.year;
    if (dto.price !== undefined) data.price = dto.price;
    if (dto.purchasePrice !== undefined) data.purchasePrice = dto.purchasePrice;
    if (dto.currency !== undefined) data.currency = dto.currency;
    if (dto.mileageKm !== undefined) data.mileageKm = dto.mileageKm;
    if (dto.condition !== undefined) data.condition = dto.condition;
    if (dto.bodyType !== undefined) data.bodyType = dto.bodyType;
    if (dto.fuelType !== undefined) data.fuelType = dto.fuelType;
    if (dto.transmission !== undefined) data.transmission = dto.transmission;
    if (dto.color !== undefined) data.color = dto.color;
    if (dto.doors !== undefined) data.doors = dto.doors;
    if (dto.seats !== undefined) data.seats = dto.seats;
    if (dto.engineDisplacementCc !== undefined) {
      data.engineDisplacementCc = dto.engineDisplacementCc;
    }
    if (dto.powerHp !== undefined) data.powerHp = dto.powerHp;
    if (dto.vin !== undefined) data.vin = dto.vin;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.featured !== undefined) data.featured = dto.featured;

    if (dto.status !== undefined) {
      data.status = dto.status;
      if (dto.status === VehicleStatus.AVAILABLE && !current.publishedAt) {
        data.publishedAt = new Date();
      }
    }

    try {
      const vehicle = await this.prisma.vehicle.update({
        where: { id },
        data,
        include: vehicleInclude,
      });

      await this.auditService.record({
        actorId,
        action: 'VEHICLE_UPDATED',
        entityType: 'Vehicle',
        entityId: id,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
        before: auditSnapshot(current),
        after: auditSnapshot(vehicle),
      });

      return mapAdminVehicle(vehicle);
    } catch (error) {
      throw mapWriteError(error, 'Ya existe un vehículo con ese VIN');
    }
  }

  /** Eliminación lógica. Nunca se ejecuta DELETE físico sobre vehículos. */
  async remove(id: string, actorId: string, meta: RequestMeta) {
    const current = await this.prisma.vehicle.findFirst({
      where: { id, deletedAt: null },
      include: vehicleInclude,
    });
    if (!current) {
      throw new NotFoundException('Vehículo no encontrado');
    }

    const [quotes, orderItems, leads, financing] = await Promise.all([
      this.prisma.quote.count({ where: { vehicleId: id } }),
      this.prisma.orderItem.count({ where: { vehicleId: id } }),
      this.prisma.lead.count({ where: { vehicleId: id } }),
      this.prisma.financingSimulation.count({ where: { vehicleId: id } }),
    ]);

    const vehicle = await this.prisma.vehicle.update({
      where: { id },
      data: { deletedAt: new Date(), updatedById: actorId },
      include: vehicleInclude,
    });

    await this.auditService.record({
      actorId,
      action: 'VEHICLE_DELETED',
      entityType: 'Vehicle',
      entityId: id,
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
      before: auditSnapshot(current),
      after: auditSnapshot(vehicle),
      metadata: {
        logicalDelete: true,
        commercialHistory: { quotes, orderItems, leads, financing },
      },
    });

    return { message: 'Vehículo eliminado correctamente', id };
  }

  async restore(id: string, actorId: string, meta: RequestMeta) {
    const current = await this.prisma.vehicle.findFirst({
      where: { id },
      include: vehicleInclude,
    });
    if (!current) {
      throw new NotFoundException('Vehículo no encontrado');
    }
    if (!current.deletedAt) {
      throw new BadRequestException('El vehículo no está eliminado');
    }
    if (current.model.deletedAt || !current.model.isActive) {
      throw new ConflictException(
        'No se puede restaurar: la marca o el modelo del vehículo está eliminado o inactivo',
      );
    }

    const vehicle = await this.prisma.vehicle.update({
      where: { id },
      data: { deletedAt: null, updatedById: actorId },
      include: vehicleInclude,
    });

    await this.auditService.record({
      actorId,
      action: 'VEHICLE_RESTORED',
      entityType: 'Vehicle',
      entityId: id,
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
      before: auditSnapshot(current),
      after: auditSnapshot(vehicle),
    });

    return mapAdminVehicle(vehicle);
  }

  // ------------------------------------------------------------------ Imágenes

  async listImages(vehicleId: string) {
    await this.ensureVehicle(vehicleId);
    const images = await this.prisma.vehicleImage.findMany({
      where: { vehicleId },
      orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
    });
    return images.map(mapImage);
  }

  async addImage(
    vehicleId: string,
    file: UploadedImage | undefined,
    dto: CreateVehicleImageDto,
    actorId: string,
    meta: RequestMeta,
  ) {
    await this.ensureVehicle(vehicleId);

    const count = await this.prisma.vehicleImage.count({ where: { vehicleId } });
    if (count >= MAX_IMAGES_PER_VEHICLE) {
      throw new ConflictException(
        `El vehículo alcanzó el máximo de ${MAX_IMAGES_PER_VEHICLE} imágenes`,
      );
    }

    this.cloudinary.validateImage(file);

    // Cloudinary es opcional: sin credenciales se usa el almacenamiento local.
    let uploaded: { url: string; publicId?: string | null };
    let provider: 'cloudinary' | 'local';
    if (this.cloudinary.isConfigured()) {
      uploaded = await this.cloudinary.upload(file);
      provider = 'cloudinary';
    } else {
      uploaded = await this.localStorage.save(file);
      provider = 'local';
    }
    const publicId = provider === 'cloudinary' ? (uploaded.publicId ?? null) : null;

    const image = await this.prisma.$transaction(
      async (tx) => {
        const makePrimary = dto.isPrimary === true || count === 0;
        if (makePrimary) {
          await tx.vehicleImage.updateMany({
            where: { vehicleId },
            data: { isPrimary: false },
          });
        }
        const aggregate = await tx.vehicleImage.aggregate({
          where: { vehicleId },
          _max: { sortOrder: true },
        });
        const sortOrder = (aggregate._max.sortOrder ?? -1) + 1;

        return tx.vehicleImage.create({
          data: {
            vehicleId,
            url: uploaded.url,
            publicId,
            altText: dto.altText ?? null,
            sortOrder,
            isPrimary: makePrimary,
          },
        });
      },
      // Neon puede tardar en la primera consulta tras reactivarse.
      { maxWait: 15000, timeout: 20000 },
    );

    await this.auditService.record({
      actorId,
      action: 'VEHICLE_IMAGE_ADDED',
      entityType: 'Vehicle',
      entityId: vehicleId,
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
      metadata: {
        imageId: image.id,
        url: image.url,
        isPrimary: image.isPrimary,
        provider,
      },
    });

    return mapImage(image);
  }

  async updateImage(
    vehicleId: string,
    imageId: string,
    dto: UpdateVehicleImageDto,
    actorId: string,
    meta: RequestMeta,
  ) {
    const current = await this.findImage(vehicleId, imageId);

    try {
      const image = await this.prisma.vehicleImage.update({
        where: { id: imageId },
        data: {
          altText: dto.altText === undefined ? undefined : dto.altText,
          sortOrder: dto.sortOrder,
        },
      });

      await this.auditService.record({
        actorId,
        action: 'VEHICLE_IMAGE_UPDATED',
        entityType: 'Vehicle',
        entityId: vehicleId,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
        before: { id: current.id, altText: current.altText, sortOrder: current.sortOrder },
        after: { id: image.id, altText: image.altText, sortOrder: image.sortOrder },
      });

      return mapImage(image);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Ya existe una imagen con ese orden en el vehículo');
      }
      throw error;
    }
  }

  async setPrimaryImage(
    vehicleId: string,
    imageId: string,
    actorId: string,
    meta: RequestMeta,
  ) {
    const current = await this.findImage(vehicleId, imageId);

    const image = await this.prisma.$transaction(
      async (tx) => {
        await tx.vehicleImage.updateMany({
          where: { vehicleId, isPrimary: true },
          data: { isPrimary: false },
        });
        return tx.vehicleImage.update({
          where: { id: imageId },
          data: { isPrimary: true },
        });
      },
      { maxWait: 15000, timeout: 20000 },
    );

    await this.auditService.record({
      actorId,
      action: 'VEHICLE_IMAGE_PRIMARY_CHANGED',
      entityType: 'Vehicle',
      entityId: vehicleId,
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
      before: { primaryImageId: current.isPrimary ? current.id : null },
      after: { primaryImageId: image.id },
    });

    return mapImage(image);
  }

  async removeImage(vehicleId: string, imageId: string, actorId: string, meta: RequestMeta) {
    const image = await this.findImage(vehicleId, imageId);

    await this.prisma.$transaction(
      async (tx) => {
        await tx.vehicleImage.delete({ where: { id: imageId } });
        if (image.isPrimary) {
          const next = await tx.vehicleImage.findFirst({
            where: { vehicleId },
            orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          });
          if (next) {
            await tx.vehicleImage.update({
              where: { id: next.id },
              data: { isPrimary: true },
            });
          }
        }
      },
      { maxWait: 15000, timeout: 20000 },
    );

    // Best-effort: si el almacenamiento falla, la referencia ya no existe en la BD.
    if (image.url.startsWith('/api/uploads/')) {
      await this.localStorage.remove(image.url);
    } else {
      await this.cloudinary.destroy(image.publicId);
    }

    await this.auditService.record({
      actorId,
      action: 'VEHICLE_IMAGE_REMOVED',
      entityType: 'Vehicle',
      entityId: vehicleId,
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
      before: { imageId: image.id, url: image.url, isPrimary: image.isPrimary },
    });

    return { message: 'Imagen eliminada correctamente', id: imageId };
  }

  // ------------------------------------------------------------------ Internos

  private async queryVehicles(query: VehicleQueryDto, mode: 'admin' | 'public') {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;

    if (
      query.minPrice !== undefined &&
      query.maxPrice !== undefined &&
      query.minPrice > query.maxPrice
    ) {
      throw new BadRequestException('El precio mínimo no puede ser mayor que el máximo');
    }
    if (
      query.yearFrom !== undefined &&
      query.yearTo !== undefined &&
      query.yearFrom > query.yearTo
    ) {
      throw new BadRequestException('El año inicial no puede ser mayor que el año final');
    }

    const where = this.buildWhere(query, mode);
    const [total, vehicles] = await Promise.all([
      this.prisma.vehicle.count({ where }),
      this.prisma.vehicle.findMany({
        where,
        include: vehicleInclude,
        orderBy: orderBy(query.sort),
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      items: vehicles.map((vehicle) =>
        mode === 'public' ? mapPublicVehicle(vehicle) : mapAdminVehicle(vehicle),
      ),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
        hasNextPage: page * pageSize < total,
      },
      filters: {
        search: query.search ?? null,
        brandId: query.brandId ?? null,
        modelId: query.modelId ?? null,
        minPrice: query.minPrice ?? null,
        maxPrice: query.maxPrice ?? null,
        year: query.year ?? null,
        yearFrom: query.yearFrom ?? null,
        yearTo: query.yearTo ?? null,
        bodyType: query.bodyType ?? null,
        fuelType: query.fuelType ?? null,
        transmission: query.transmission ?? null,
        condition: query.condition ?? null,
        status: mode === 'public' ? VehicleStatus.AVAILABLE : (query.status ?? null),
        sort: query.sort ?? 'newest',
      },
    };
  }

  private buildWhere(query: VehicleQueryDto, mode: 'admin' | 'public'): Prisma.VehicleWhereInput {
    const where: Prisma.VehicleWhereInput = {};

    if (mode === 'public') {
      where.deletedAt = null;
      where.status = VehicleStatus.AVAILABLE;
    } else {
      where.deletedAt = query.includeDeleted ? undefined : null;
      if (query.status) {
        where.status = query.status;
      }
    }

    const model: Prisma.VehicleModelWhereInput = {};
    if (query.brandId) {
      model.brandId = query.brandId;
    }
    if (query.modelId) {
      where.modelId = query.modelId;
    }
    if (mode === 'public') {
      model.deletedAt = null;
      model.isActive = true;
      model.brand = { deletedAt: null, isActive: true };
    }
    if (Object.keys(model).length > 0) {
      where.model = model;
    }

    if (query.search) {
      const search = query.search.trim();
      if (search) {
        where.OR = [
          { model: { name: { contains: search, mode: 'insensitive' } } },
          { model: { brand: { name: { contains: search, mode: 'insensitive' } } } },
          { color: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
          { vin: { contains: search, mode: 'insensitive' } },
        ];
      }
    }

    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      where.price = {
        gte: query.minPrice ?? undefined,
        lte: query.maxPrice ?? undefined,
      };
    }

    if (query.year !== undefined) {
      where.year = query.year;
    } else if (query.yearFrom !== undefined || query.yearTo !== undefined) {
      where.year = {
        gte: query.yearFrom ?? undefined,
        lte: query.yearTo ?? undefined,
      };
    }

    if (query.bodyType) where.bodyType = query.bodyType;
    if (query.fuelType) where.fuelType = query.fuelType;
    if (query.transmission) where.transmission = query.transmission;
    if (query.condition) where.condition = query.condition;
    if (query.featured !== undefined) where.featured = query.featured;

    return where;
  }

  private async findUsableModel(modelId: string): Promise<UsableModel> {
    const model = await this.prisma.vehicleModel.findFirst({
      where: {
        id: modelId,
        deletedAt: null,
        isActive: true,
        brand: { deletedAt: null, isActive: true },
      },
      include: { brand: true },
    });
    if (!model) {
      throw new BadRequestException('La marca o el modelo seleccionado no es válido');
    }
    return model;
  }

  private async assertVinAvailable(vin: string, excludeId?: string): Promise<void> {
    const existing = await this.prisma.vehicle.findUnique({
      where: { vin },
      select: { id: true, deletedAt: true },
    });
    if (existing && existing.id !== excludeId) {
      throw new ConflictException(
        existing.deletedAt
          ? 'Existe un vehículo eliminado con ese VIN. Restáuralo o registra otro VIN.'
          : 'Ya existe un vehículo con ese VIN',
      );
    }
  }

  private async ensureVehicle(vehicleId: string) {
    const vehicle = await this.prisma.vehicle.findFirst({
      where: { id: vehicleId, deletedAt: null },
      select: { id: true },
    });
    if (!vehicle) {
      throw new NotFoundException('Vehículo no encontrado');
    }
    return vehicle;
  }

  private async findImage(vehicleId: string, imageId: string) {
    await this.ensureVehicle(vehicleId);
    const image = await this.prisma.vehicleImage.findFirst({
      where: { id: imageId, vehicleId },
    });
    if (!image) {
      throw new NotFoundException('Imagen no encontrada');
    }
    return image;
  }
}

function buildVehicleSlug(brandName: string, modelName: string, year: number): string {
  return `${slugify(brandName, 50)}-${slugify(modelName, 60)}-${year}-${randomSuffix(4)}`.slice(
    0,
    180,
  );
}

function orderBy(sort?: string): Prisma.VehicleOrderByWithRelationInput[] {
  switch (sort) {
    case 'price_asc':
      return [{ price: 'asc' }];
    case 'price_desc':
      return [{ price: 'desc' }];
    case 'year_desc':
      return [{ year: 'desc' }];
    case 'year_asc':
      return [{ year: 'asc' }];
    case 'oldest':
      return [{ createdAt: 'asc' }];
    case 'featured':
      return [{ featured: 'desc' }, { publishedAt: 'desc' }];
    case 'newest':
    default:
      return [{ createdAt: 'desc' }];
  }
}

function auditSnapshot(vehicle: VehicleWithRelations) {
  return {
    id: vehicle.id,
    slug: vehicle.slug,
    modelId: vehicle.modelId,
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
    publishedAt: vehicle.publishedAt,
    deletedAt: vehicle.deletedAt,
  };
}

function mapWriteError(error: unknown, message: string): unknown {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    return new ConflictException(message);
  }
  return error;
}

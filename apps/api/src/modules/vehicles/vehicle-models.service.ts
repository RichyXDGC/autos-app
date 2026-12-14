import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { RequestMeta } from '../../common/security/request-meta';
import { slugify } from '../../common/utils/slug';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  CreateVehicleModelDto,
  UpdateVehicleModelDto,
  VehicleModelQueryDto,
} from './dto/vehicle-model.dto';

type ModelWithBrand = Prisma.VehicleModelGetPayload<{
  include: { brand: true; _count: { select: { vehicles: true } } };
}>;

function toModel(model: ModelWithBrand) {
  return {
    id: model.id,
    brandId: model.brandId,
    name: model.name,
    slug: model.slug,
    description: model.description,
    isActive: model.isActive,
    createdAt: model.createdAt,
    updatedAt: model.updatedAt,
    deletedAt: model.deletedAt,
    vehiclesCount: model._count.vehicles,
    brand: {
      id: model.brand.id,
      name: model.brand.name,
      slug: model.brand.slug,
      logoUrl: model.brand.logoUrl,
      isActive: model.brand.isActive,
      deletedAt: model.brand.deletedAt,
    },
  };
}

function snapshot(model: Prisma.VehicleModelGetPayload<Record<string, never>>) {
  return {
    id: model.id,
    brandId: model.brandId,
    name: model.name,
    slug: model.slug,
    description: model.description,
    isActive: model.isActive,
    deletedAt: model.deletedAt,
  };
}

const includeCounts = {
  brand: true,
  _count: { select: { vehicles: true } },
} satisfies Prisma.VehicleModelInclude;

@Injectable()
export class VehicleModelsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async list(query: VehicleModelQueryDto) {
    const where: Prisma.VehicleModelWhereInput = {};
    if (!query.includeDeleted) {
      where.deletedAt = null;
    }
    if (query.brandId) {
      where.brandId = query.brandId;
    }
    if (query.search) {
      where.name = { contains: query.search, mode: 'insensitive' };
    }

    const models = await this.prisma.vehicleModel.findMany({
      where,
      include: includeCounts,
      orderBy: [{ brand: { name: 'asc' } }, { name: 'asc' }],
    });

    return { items: models.map(toModel), total: models.length };
  }

  async findOne(id: string) {
    const model = await this.prisma.vehicleModel.findFirst({
      where: { id, deletedAt: null },
      include: includeCounts,
    });
    if (!model) {
      throw new NotFoundException('Modelo no encontrado');
    }
    return toModel(model);
  }

  async publicList(brandId?: string) {
    const models = await this.prisma.vehicleModel.findMany({
      where: {
        deletedAt: null,
        isActive: true,
        brand: { deletedAt: null, isActive: true },
        ...(brandId ? { brandId } : {}),
      },
      include: { brand: { select: { id: true, name: true, slug: true } } },
      orderBy: [{ brand: { name: 'asc' } }, { name: 'asc' }],
    });

    return models.map((model) => ({
      id: model.id,
      name: model.name,
      slug: model.slug,
      description: model.description,
      brand: model.brand,
    }));
  }

  async create(dto: CreateVehicleModelDto, actorId: string, meta: RequestMeta) {
    const brand = await this.prisma.brand.findFirst({
      where: { id: dto.brandId, deletedAt: null },
      select: { id: true, isActive: true },
    });
    if (!brand) {
      throw new BadRequestException('La marca seleccionada no existe o fue eliminada');
    }
    if (!brand.isActive) {
      throw new BadRequestException('La marca seleccionada está inactiva');
    }

    const name = normalizeName(dto.name);
    const slug = slugify(name, 120);

    const existing = await this.prisma.vehicleModel.findFirst({
      where: {
        brandId: dto.brandId,
        OR: [{ name: { equals: name, mode: 'insensitive' } }, { slug }],
      },
      select: { deletedAt: true },
    });
    if (existing) {
      throw new ConflictException(
        existing.deletedAt
          ? 'Existe un modelo eliminado con ese nombre en la marca. Restáuralo o usa otro nombre.'
          : 'Ya existe un modelo con ese nombre en la marca',
      );
    }

    try {
      const model = await this.prisma.vehicleModel.create({
        data: {
          brandId: dto.brandId,
          name,
          slug,
          description: dto.description ?? null,
          isActive: dto.isActive ?? true,
        },
        include: includeCounts,
      });

      await this.auditService.record({
        actorId,
        action: 'VEHICLE_MODEL_CREATED',
        entityType: 'VehicleModel',
        entityId: model.id,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
        after: snapshot(model),
      });

      return toModel(model);
    } catch (error) {
      if (isUniqueError(error)) {
        throw new ConflictException('Ya existe un modelo con ese nombre en la marca');
      }
      throw error;
    }
  }

  async update(id: string, dto: UpdateVehicleModelDto, actorId: string, meta: RequestMeta) {
    const current = await this.prisma.vehicleModel.findFirst({
      where: { id, deletedAt: null },
    });
    if (!current) {
      throw new NotFoundException('Modelo no encontrado');
    }

    const name = dto.name !== undefined ? normalizeName(dto.name) : undefined;
    if (name && name.toLowerCase() !== current.name.toLowerCase()) {
      const duplicate = await this.prisma.vehicleModel.findFirst({
        where: {
          id: { not: id },
          brandId: current.brandId,
          deletedAt: null,
          name: { equals: name, mode: 'insensitive' },
        },
        select: { id: true },
      });
      if (duplicate) {
        throw new ConflictException('Ya existe un modelo con ese nombre en la marca');
      }
    }

    try {
      const model = await this.prisma.vehicleModel.update({
        where: { id },
        data: {
          name,
          description: dto.description === undefined ? undefined : dto.description,
          isActive: dto.isActive,
        },
        include: includeCounts,
      });

      await this.auditService.record({
        actorId,
        action: 'VEHICLE_MODEL_UPDATED',
        entityType: 'VehicleModel',
        entityId: id,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
        before: snapshot(current),
        after: snapshot(model),
      });

      return toModel(model);
    } catch (error) {
      if (isUniqueError(error)) {
        throw new ConflictException('Ya existe un modelo con ese nombre en la marca');
      }
      throw error;
    }
  }

  async remove(id: string, actorId: string, meta: RequestMeta) {
    const current = await this.prisma.vehicleModel.findFirst({
      where: { id, deletedAt: null },
    });
    if (!current) {
      throw new NotFoundException('Modelo no encontrado');
    }

    const activeVehicles = await this.prisma.vehicle.count({
      where: { modelId: id, deletedAt: null },
    });
    if (activeVehicles > 0) {
      throw new ConflictException(
        `No se puede eliminar el modelo: tiene ${activeVehicles} vehículo(s) activos.`,
      );
    }

    const model = await this.prisma.vehicleModel.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
      include: includeCounts,
    });

    await this.auditService.record({
      actorId,
      action: 'VEHICLE_MODEL_DELETED',
      entityType: 'VehicleModel',
      entityId: id,
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
      before: snapshot(current),
      after: snapshot(model),
    });

    return { message: 'Modelo eliminado correctamente', id };
  }

  async restore(id: string, actorId: string, meta: RequestMeta) {
    const current = await this.prisma.vehicleModel.findFirst({
      where: { id },
      include: { brand: { select: { deletedAt: true, isActive: true } } },
    });
    if (!current) {
      throw new NotFoundException('Modelo no encontrado');
    }
    if (!current.deletedAt) {
      throw new BadRequestException('El modelo no está eliminado');
    }
    if (current.brand.deletedAt || !current.brand.isActive) {
      throw new ConflictException('No se puede restaurar: la marca está eliminada o inactiva');
    }

    const conflict = await this.prisma.vehicleModel.findFirst({
      where: {
        id: { not: id },
        brandId: current.brandId,
        deletedAt: null,
        OR: [{ name: { equals: current.name, mode: 'insensitive' } }, { slug: current.slug }],
      },
      select: { id: true },
    });
    if (conflict) {
      throw new ConflictException(
        'No se puede restaurar: ya existe un modelo activo con el mismo nombre en la marca',
      );
    }

    const model = await this.prisma.vehicleModel.update({
      where: { id },
      data: { deletedAt: null, isActive: true },
      include: includeCounts,
    });

    await this.auditService.record({
      actorId,
      action: 'VEHICLE_MODEL_RESTORED',
      entityType: 'VehicleModel',
      entityId: id,
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
      before: snapshot(current),
      after: snapshot(model),
    });

    return toModel(model);
  }
}

function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

function isUniqueError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { slugify } from '../../common/utils/slug';
import { RequestMeta } from '../../common/security/request-meta';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { BrandQueryDto, CreateBrandDto, UpdateBrandDto } from './dto/brand.dto';

type BrandRecord = Prisma.BrandGetPayload<{
  include: { _count: { select: { models: true } } };
}>;

function toBrand(brand: BrandRecord) {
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
    modelsCount: brand._count.models,
  };
}

function snapshot(brand: Prisma.BrandGetPayload<Record<string, never>>) {
  return {
    id: brand.id,
    name: brand.name,
    slug: brand.slug,
    logoUrl: brand.logoUrl,
    description: brand.description,
    isActive: brand.isActive,
    deletedAt: brand.deletedAt,
  };
}

@Injectable()
export class BrandsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async list(query: BrandQueryDto) {
    const where: Prisma.BrandWhereInput = {};
    if (!query.includeDeleted) {
      where.deletedAt = null;
    }
    if (query.search) {
      where.name = { contains: query.search, mode: 'insensitive' };
    }

    const brands = await this.prisma.brand.findMany({
      where,
      include: { _count: { select: { models: true } } },
      orderBy: { name: 'asc' },
    });

    return { items: brands.map(toBrand), total: brands.length };
  }

  async findOne(id: string) {
    const brand = await this.prisma.brand.findFirst({
      where: { id, deletedAt: null },
      include: { _count: { select: { models: true } } },
    });
    if (!brand) {
      throw new NotFoundException('Marca no encontrada');
    }
    return toBrand(brand);
  }

  /** Listado público: solo marcas activas con modelos activos. */
  async publicList() {
    const brands = await this.prisma.brand.findMany({
      where: { deletedAt: null, isActive: true },
      orderBy: { name: 'asc' },
      include: {
        models: {
          where: { deletedAt: null, isActive: true },
          orderBy: { name: 'asc' },
          select: { id: true, name: true, slug: true },
        },
        _count: { select: { models: true } },
      },
    });
    return brands.map((brand) => ({
      id: brand.id,
      name: brand.name,
      slug: brand.slug,
      logoUrl: brand.logoUrl,
      description: brand.description,
      models: brand.models,
    }));
  }

  async publicFind(identifier: string) {
    const brand = await this.prisma.brand.findFirst({
      where: {
        deletedAt: null,
        isActive: true,
        OR: [{ id: identifier }, { slug: identifier }],
      },
      include: {
        models: {
          where: { deletedAt: null, isActive: true },
          orderBy: { name: 'asc' },
          select: { id: true, name: true, slug: true, description: true },
        },
      },
    });
    if (!brand) {
      throw new NotFoundException('Marca no encontrada');
    }
    return {
      id: brand.id,
      name: brand.name,
      slug: brand.slug,
      logoUrl: brand.logoUrl,
      description: brand.description,
      models: brand.models,
    };
  }

  async create(dto: CreateBrandDto, actorId: string, meta: RequestMeta) {
    const name = normalizeName(dto.name);
    const slug = slugify(name, 100);

    const existing = await this.prisma.brand.findFirst({
      where: {
        OR: [{ name: { equals: name, mode: 'insensitive' } }, { slug }],
      },
      select: { deletedAt: true },
    });
    if (existing) {
      throw new ConflictException(
        existing.deletedAt
          ? 'Existe una marca eliminada con ese nombre. Restáurala o usa otro nombre.'
          : 'Ya existe una marca con ese nombre',
      );
    }

    try {
      const brand = await this.prisma.brand.create({
        data: {
          name,
          slug,
          logoUrl: dto.logoUrl ?? null,
          description: dto.description ?? null,
          isActive: dto.isActive ?? true,
        },
        include: { _count: { select: { models: true } } },
      });

      await this.auditService.record({
        actorId,
        action: 'BRAND_CREATED',
        entityType: 'Brand',
        entityId: brand.id,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
        after: snapshot(brand),
      });

      return toBrand(brand);
    } catch (error) {
      if (isUniqueError(error)) {
        throw new ConflictException('Ya existe una marca con ese nombre o slug');
      }
      throw error;
    }
  }

  async update(id: string, dto: UpdateBrandDto, actorId: string, meta: RequestMeta) {
    const current = await this.prisma.brand.findFirst({ where: { id, deletedAt: null } });
    if (!current) {
      throw new NotFoundException('Marca no encontrada');
    }

    const name = dto.name !== undefined ? normalizeName(dto.name) : undefined;
    if (name && name.toLowerCase() !== current.name.toLowerCase()) {
      const duplicate = await this.prisma.brand.findFirst({
        where: {
          id: { not: id },
          name: { equals: name, mode: 'insensitive' },
          deletedAt: null,
        },
        select: { id: true },
      });
      if (duplicate) {
        throw new ConflictException('Ya existe una marca con ese nombre');
      }
    }

    try {
      const brand = await this.prisma.brand.update({
        where: { id },
        data: {
          name,
          logoUrl: dto.logoUrl === undefined ? undefined : dto.logoUrl,
          description: dto.description === undefined ? undefined : dto.description,
          isActive: dto.isActive,
        },
        include: { _count: { select: { models: true } } },
      });

      await this.auditService.record({
        actorId,
        action: 'BRAND_UPDATED',
        entityType: 'Brand',
        entityId: id,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
        before: snapshot(current),
        after: snapshot(brand),
      });

      return toBrand(brand);
    } catch (error) {
      if (isUniqueError(error)) {
        throw new ConflictException('Ya existe una marca con ese nombre');
      }
      throw error;
    }
  }

  async remove(id: string, actorId: string, meta: RequestMeta) {
    const current = await this.prisma.brand.findFirst({
      where: { id, deletedAt: null },
      include: { _count: { select: { models: true } } },
    });
    if (!current) {
      throw new NotFoundException('Marca no encontrada');
    }

    const modelIds = await this.prisma.vehicleModel.findMany({
      where: { brandId: id, deletedAt: null },
      select: { id: true },
    });
    const activeVehicles = modelIds.length
      ? await this.prisma.vehicle.count({
          where: { modelId: { in: modelIds.map((model) => model.id) }, deletedAt: null },
        })
      : 0;

    if (modelIds.length > 0 || activeVehicles > 0) {
      throw new ConflictException(
        `No se puede eliminar la marca: tiene ${modelIds.length} modelo(s) y ${activeVehicles} vehículo(s) activos.`,
      );
    }

    const brand = await this.prisma.brand.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
      include: { _count: { select: { models: true } } },
    });

    await this.auditService.record({
      actorId,
      action: 'BRAND_DELETED',
      entityType: 'Brand',
      entityId: id,
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
      before: snapshot(current),
      after: snapshot(brand),
    });

    return { message: 'Marca eliminada correctamente', id };
  }

  async restore(id: string, actorId: string, meta: RequestMeta) {
    const current = await this.prisma.brand.findFirst({ where: { id } });
    if (!current) {
      throw new NotFoundException('Marca no encontrada');
    }
    if (!current.deletedAt) {
      throw new BadRequestException('La marca no está eliminada');
    }

    const conflict = await this.prisma.brand.findFirst({
      where: {
        id: { not: id },
        deletedAt: null,
        OR: [{ name: { equals: current.name, mode: 'insensitive' } }, { slug: current.slug }],
      },
      select: { id: true },
    });
    if (conflict) {
      throw new ConflictException(
        'No se puede restaurar: ya existe una marca activa con el mismo nombre o slug',
      );
    }

    const brand = await this.prisma.brand.update({
      where: { id },
      data: { deletedAt: null, isActive: true },
      include: { _count: { select: { models: true } } },
    });

    await this.auditService.record({
      actorId,
      action: 'BRAND_RESTORED',
      entityType: 'Brand',
      entityId: id,
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
      before: snapshot(current),
      after: snapshot(brand),
    });

    return toBrand(brand);
  }
}

function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

function isUniqueError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

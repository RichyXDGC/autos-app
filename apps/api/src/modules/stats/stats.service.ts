import { Injectable } from '@nestjs/common';
import { LoginEvent, VehicleStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

const DAY_MS = 24 * 60 * 60 * 1000;
const LAST_DAYS = 7;

const STATUS_LABELS: Record<VehicleStatus, string> = {
  DRAFT: 'Borrador',
  AVAILABLE: 'Disponible',
  RESERVED: 'Reservado',
  SOLD: 'Vendido',
  ARCHIVED: 'Archivado',
};

const EVENT_LABELS: Record<LoginEvent, string> = {
  LOGIN_SUCCESS: 'Ingreso exitoso',
  LOGIN_FAILED: 'Ingreso fallido',
  LOGOUT: 'Salida',
  PASSWORD_RESET_REQUEST: 'Recuperación solicitada',
  PASSWORD_RESET_SUCCESS: 'Contraseña restablecida',
  CAPTCHA_FAILED: 'CAPTCHA fallido',
  ACCOUNT_LOCKED: 'Cuenta bloqueada',
  ACCOUNT_UNLOCKED: 'Cuenta desbloqueada',
};

export interface DayBucket {
  date: string;
  label: string;
  ingresos: number;
  salidas: number;
  fallos: number;
}

@Injectable()
export class StatsService {
  constructor(private readonly prisma: PrismaService) {}

  async summary() {
    const now = new Date();
    const startOfToday = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
    const since = new Date(startOfToday.getTime() - (LAST_DAYS - 1) * DAY_MS);

    const [
      activeVehicles,
      deletedVehicles,
      inventoryAggregate,
      activeBrands,
      totalUsers,
      totalAccessEvents,
      statusGroups,
      modelGroups,
      eventGroups,
      recentEvents,
    ] = await Promise.all([
      this.prisma.vehicle.count({ where: { deletedAt: null } }),
      this.prisma.vehicle.count({ where: { deletedAt: { not: null } } }),
      this.prisma.vehicle.aggregate({
        where: { deletedAt: null },
        _sum: { price: true },
      }),
      this.prisma.brand.count({ where: { deletedAt: null, isActive: true } }),
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.loginAttempt.count(),
      this.prisma.vehicle.groupBy({
        by: ['status'],
        where: { deletedAt: null },
        _count: { _all: true },
      }),
      this.prisma.vehicle.groupBy({
        by: ['modelId'],
        where: { deletedAt: null },
        _count: { _all: true },
      }),
      this.prisma.loginAttempt.groupBy({
        by: ['event'],
        _count: { _all: true },
      }),
      this.prisma.loginAttempt.findMany({
        where: { createdAt: { gte: since } },
        select: { event: true, createdAt: true },
      }),
    ]);

    const vehiclesByStatus = Object.values(VehicleStatus).map((status) => ({
      status,
      label: STATUS_LABELS[status],
      count: statusGroups.find((group) => group.status === status)?._count._all ?? 0,
    }));

    const vehiclesByBrand = await this.aggregateByBrand(modelGroups);

    const accessEventsByType = Object.values(LoginEvent)
      .map((event) => ({
        event,
        label: EVENT_LABELS[event],
        count: eventGroups.find((group) => group.event === event)?._count._all ?? 0,
      }))
      .filter((entry) => entry.count > 0)
      .sort((left, right) => right.count - left.count);

    return {
      generatedAt: now.toISOString(),
      totals: {
        activeVehicles,
        deletedVehicles,
        inventoryValue: (inventoryAggregate._sum.price ?? 0).toString(),
        activeBrands,
        totalUsers,
        totalAccessEvents,
      },
      vehiclesByBrand,
      vehiclesByStatus,
      accessEventsByType,
      accessLast7Days: buildDailySeries(recentEvents, since),
    };
  }

  private async aggregateByBrand(
    groups: Array<{ modelId: string; _count: { _all: number } }>,
  ): Promise<Array<{ brandId: string; brandName: string; count: number }>> {
    if (groups.length === 0) {
      return [];
    }

    const models = await this.prisma.vehicleModel.findMany({
      where: { id: { in: groups.map((group) => group.modelId) } },
      select: { id: true, brand: { select: { id: true, name: true } } },
    });
    const brandByModel = new Map(models.map((model) => [model.id, model.brand]));

    const totals = new Map<string, { brandId: string; brandName: string; count: number }>();
    for (const group of groups) {
      const brand = brandByModel.get(group.modelId);
      if (!brand) {
        continue;
      }
      const entry =
        totals.get(brand.id) ?? { brandId: brand.id, brandName: brand.name, count: 0 };
      entry.count += group._count._all;
      totals.set(brand.id, entry);
    }

    return [...totals.values()].sort((left, right) => right.count - left.count);
  }
}

function buildDailySeries(
  events: Array<{ event: LoginEvent; createdAt: Date }>,
  since: Date,
): DayBucket[] {
  const buckets = new Map<string, DayBucket>();

  for (let index = 0; index < LAST_DAYS; index += 1) {
    const date = new Date(since.getTime() + index * DAY_MS);
    const iso = date.toISOString().slice(0, 10);
    buckets.set(iso, {
      date: iso,
      label: `${iso.slice(8, 10)}/${iso.slice(5, 7)}`,
      ingresos: 0,
      salidas: 0,
      fallos: 0,
    });
  }

  for (const event of events) {
    const bucket = buckets.get(event.createdAt.toISOString().slice(0, 10));
    if (!bucket) {
      continue;
    }
    if (event.event === LoginEvent.LOGIN_SUCCESS) {
      bucket.ingresos += 1;
    } else if (event.event === LoginEvent.LOGOUT) {
      bucket.salidas += 1;
    } else if (
      event.event === LoginEvent.LOGIN_FAILED ||
      event.event === LoginEvent.CAPTCHA_FAILED
    ) {
      bucket.fallos += 1;
    }
  }

  return [...buckets.values()];
}

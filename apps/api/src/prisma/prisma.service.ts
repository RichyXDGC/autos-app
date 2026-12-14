import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

/**
 * Neon puede tardar en reactivarse tras un periodo inactivo. Prisma usa 5 s por
 * defecto; ampliamos el margen sin exponer ni registrar la cadena de conexión.
 */
function resolveDatabaseUrl(): string | undefined {
  const raw = process.env.DATABASE_URL;
  if (!raw) {
    return undefined;
  }
  try {
    const url = new URL(raw);
    if (!url.searchParams.has('connect_timeout')) {
      url.searchParams.set('connect_timeout', '20');
    }
    return url.toString();
  } catch {
    return raw;
  }
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor() {
    const url = resolveDatabaseUrl();
    super(url ? { datasources: { db: { url } } } : undefined);
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}

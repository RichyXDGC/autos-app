import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import type { Role } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  PERMISSION_DEFINITIONS,
  ROLE_DEFINITIONS,
  ROLE_PERMISSIONS,
  ROLES,
  type RoleName,
} from '../../common/rbac.constants';

/**
 * Garantiza que los roles y permisos base existan en la base. La operación es
 * idempotente y se ejecuta al arrancar el módulo.
 */
@Injectable()
export class RbacService implements OnModuleInit {
  private readonly logger = new Logger(RbacService.name);
  private seedPromise: Promise<void> | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.ensureDefaults();
    } catch {
      this.logger.warn('No se pudieron inicializar roles/permisos; se reintentará al usarlos');
    }
  }

  ensureDefaults(): Promise<void> {
    this.seedPromise ??= this.seed().catch((error) => {
      this.seedPromise = null;
      throw error;
    });
    return this.seedPromise;
  }

  async getOrCreateRole(name: RoleName | string): Promise<Role> {
    const existing = await this.prisma.role.findUnique({ where: { name } });
    if (existing) {
      return existing;
    }

    await this.ensureDefaults();
    const created = await this.prisma.role.findUnique({ where: { name } });
    if (created) {
      return created;
    }

    return this.prisma.role.create({
      data: {
        name,
        description: `Rol ${name}`,
        isSystem: false,
        isActive: true,
      },
    });
  }

  private async seed(): Promise<void> {
    for (const permission of PERMISSION_DEFINITIONS) {
      await this.prisma.permission.upsert({
        where: { code: permission.code },
        update: {
          name: permission.name,
          module: permission.module,
          description: permission.description,
        },
        create: permission,
      });
    }

    for (const role of ROLE_DEFINITIONS) {
      await this.prisma.role.upsert({
        where: { name: role.name },
        update: { description: role.description, isSystem: true, isActive: true },
        create: {
          name: role.name,
          description: role.description,
          isSystem: true,
          isActive: true,
        },
      });
    }

    for (const roleDefinition of ROLE_DEFINITIONS) {
      const role = await this.prisma.role.findUnique({ where: { name: roleDefinition.name } });
      if (!role) {
        continue;
      }
      const permissions = await this.prisma.permission.findMany({
        where: { code: { in: ROLE_PERMISSIONS[roleDefinition.name] } },
        select: { id: true },
      });
      await this.prisma.$transaction(
        permissions.map((permission) =>
          this.prisma.rolePermission.upsert({
            where: {
              roleId_permissionId: { roleId: role.id, permissionId: permission.id },
            },
            update: {},
            create: { roleId: role.id, permissionId: permission.id },
          }),
        ),
      );
    }

    this.logger.log(`RBAC inicializado (${ROLE_DEFINITIONS.map((r) => r.name).join(', ')})`);
  }
}

export const PUBLIC_REGISTRATION_ROLE = ROLES.CLIENT;

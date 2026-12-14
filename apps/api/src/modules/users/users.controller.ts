import {
  Controller,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { LoginEvent } from '@prisma/client';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PERMISSIONS, ROLES } from '../../common/rbac.constants';
import { getRequestMeta } from '../../common/security/request-meta';
import type { AuthUser } from '../../common/types/auth-user';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

/**
 * Endpoints mínimos de RBAC y operaciones administrativas de seguridad.
 * No implementan CRUD de usuarios.
 */
@ApiTags('Usuarios')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  @Get('admin')
  @Roles(ROLES.ADMIN)
  @ApiOperation({ summary: 'Comprueba acceso al área de administración' })
  adminOnly(@CurrentUser() user: AuthUser) {
    return {
      message: 'Acceso administrativo concedido',
      scope: 'admin',
      user: summary(user),
    };
  }

  @Get('commercial')
  @Roles(ROLES.ADMIN, ROLES.SELLER)
  @ApiOperation({ summary: 'Comprueba acceso al área comercial' })
  commercial(@CurrentUser() user: AuthUser) {
    return {
      message: 'Acceso a operaciones comerciales concedido',
      scope: 'commercial',
      user: summary(user),
    };
  }

  @Get('client')
  @Roles(ROLES.CLIENT)
  @ApiOperation({ summary: 'Comprueba acceso al área de cliente' })
  clientArea(@CurrentUser() user: AuthUser) {
    return {
      message: 'Acceso al área de cliente concedido',
      scope: 'client',
      user: summary(user),
    };
  }

  @Get('audit')
  @Permissions(PERMISSIONS.AUDIT_READ)
  @ApiOperation({ summary: 'Comprueba acceso al área de auditoría' })
  audit(@CurrentUser() user: AuthUser) {
    return {
      message: 'Acceso a auditoría concedido',
      scope: 'audit',
      user: summary(user),
    };
  }

  /** Desbloqueo administrativo de una cuenta bloqueada por intentos fallidos. */
  @Post(':id/unlock')
  @HttpCode(200)
  @Roles(ROLES.ADMIN)
  @Permissions(PERMISSIONS.USERS_MANAGE)
  @ApiOperation({ summary: 'Desbloquea una cuenta bloqueada por intentos fallidos' })
  async unlock(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const target = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        status: true,
        failedLoginAttempts: true,
        lockedUntil: true,
        deletedAt: true,
      },
    });
    if (!target || target.deletedAt) {
      throw new NotFoundException('Usuario no encontrado');
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: { failedLoginAttempts: 0, lockedUntil: null },
      select: {
        id: true,
        email: true,
        status: true,
        failedLoginAttempts: true,
        lockedUntil: true,
      },
    });

    const meta = getRequestMeta(req);
    await this.auditService.record({
      actorId: actor.id,
      action: 'ACCOUNT_UNLOCKED_BY_ADMIN',
      entityType: 'User',
      entityId: id,
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
      metadata: {
        previousLockedUntil: target.lockedUntil,
        previousFailedAttempts: target.failedLoginAttempts,
      },
    });
    await this.auditService.recordLoginAttempt({
      userId: id,
      emailAttempted: target.email,
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
      event: LoginEvent.ACCOUNT_UNLOCKED,
      success: true,
      captchaPassed: null,
    });

    return { message: 'Cuenta desbloqueada correctamente', user: updated };
  }

  /** Revoca todas las sesiones activas de un usuario (cambio administrativo). */
  @Post(':id/revoke-sessions')
  @HttpCode(200)
  @Roles(ROLES.ADMIN)
  @Permissions(PERMISSIONS.USERS_MANAGE)
  @ApiOperation({ summary: 'Revoca todas las sesiones activas de un usuario' })
  async revokeSessions(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    const target = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, email: true, deletedAt: true },
    });
    if (!target || target.deletedAt) {
      throw new NotFoundException('Usuario no encontrado');
    }

    const meta = getRequestMeta(req);
    const revoked = await this.prisma.refreshToken.updateMany({
      where: { userId: id, revokedAt: null },
      data: { revokedAt: new Date(), revokedByIp: meta.ip },
    });

    await this.auditService.record({
      actorId: actor.id,
      action: 'USER_SESSIONS_REVOKED_BY_ADMIN',
      entityType: 'User',
      entityId: id,
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
      metadata: { sessionsRevoked: revoked.count },
    });

    return {
      message: 'Sesiones revocadas correctamente',
      revokedSessions: revoked.count,
    };
  }
}

function summary(user: AuthUser) {
  return { id: user.id, email: user.email, roles: user.roles, permissions: user.permissions };
}

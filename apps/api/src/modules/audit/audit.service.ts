import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { LoginEvent, Prisma } from '@prisma/client';
import { parseUserAgent } from '../../common/security/user-agent';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuditQueryDto } from './dto/audit-query.dto';

type AuditDirection = 'IN' | 'OUT' | 'NONE';

const LOGIN_EVENTS = new Set<string>(Object.values(LoginEvent));

const OUT_ACTIONS = new Set([
  'LOGOUT',
  'SESSION_EXPIRED',
  'SESSION_REUSE_DETECTED',
  'SESSION_INVALIDATED',
  'USER_SESSIONS_REVOKED_BY_ADMIN',
  'PASSWORD_RESET_COMPLETED',
]);

const EVENT_LABELS: Record<string, string> = {
  USER_REGISTERED: 'Registro de usuario',
  LOGIN_SUCCESS: 'Inicio de sesión',
  LOGIN_FAILED: 'Inicio de sesión fallido',
  LOGOUT: 'Cierre de sesión explícito',
  PASSWORD_RESET_REQUEST: 'Recuperación solicitada',
  PASSWORD_RESET_REQUESTED: 'Recuperación solicitada',
  PASSWORD_RESET_SUCCESS: 'Contraseña restablecida',
  PASSWORD_RESET_COMPLETED: 'Contraseña restablecida',
  CAPTCHA_FAILED: 'CAPTCHA fallido',
  ACCOUNT_LOCKED: 'Cuenta bloqueada',
  ACCOUNT_UNLOCKED: 'Cuenta desbloqueada',
  ACCOUNT_UNLOCKED_BY_ADMIN: 'Cuenta desbloqueada por administrador',
  SESSION_REFRESHED: 'Sesión renovada',
  SESSION_EXPIRED: 'Sesión expirada',
  SESSION_REUSE_DETECTED: 'Reutilización de token detectada',
  SESSION_INVALIDATED: 'Sesión invalidada',
  USER_SESSIONS_REVOKED_BY_ADMIN: 'Sesiones revocadas por administrador',
  BRAND_CREATED: 'Marca creada',
  BRAND_UPDATED: 'Marca actualizada',
  BRAND_DELETED: 'Marca eliminada',
  BRAND_RESTORED: 'Marca restaurada',
  VEHICLE_MODEL_CREATED: 'Modelo creado',
  VEHICLE_MODEL_UPDATED: 'Modelo actualizado',
  VEHICLE_MODEL_DELETED: 'Modelo eliminado',
  VEHICLE_MODEL_RESTORED: 'Modelo restaurado',
  VEHICLE_CREATED: 'Vehículo registrado',
  VEHICLE_UPDATED: 'Vehículo actualizado',
  VEHICLE_DELETED: 'Vehículo eliminado',
  VEHICLE_RESTORED: 'Vehículo restaurado',
  VEHICLE_IMAGE_ADDED: 'Imagen agregada',
  VEHICLE_IMAGE_UPDATED: 'Imagen actualizada',
  VEHICLE_IMAGE_PRIMARY_CHANGED: 'Imagen principal cambiada',
  VEHICLE_IMAGE_REMOVED: 'Imagen eliminada',
};

export interface AuditEventItem {
  id: string;
  source: 'access' | 'audit';
  event: string;
  label: string;
  direction: AuditDirection;
  success: boolean;
  user: {
    id: string | null;
    email: string | null;
    fullName: string | null;
  } | null;
  ip: string | null;
  userAgent: string | null;
  browser: string | null;
  os: string | null;
  createdAt: Date;
  failureReason: string | null;
  entityType: string | null;
  entityId: string | null;
  metadata: unknown;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Registro de auditoría tolerante a fallos: nunca rompe la operación principal. */
  async record(data: Prisma.AuditLogUncheckedCreateInput): Promise<void> {
    try {
      await this.prisma.auditLog.create({ data });
    } catch {
      this.logger.warn('No se pudo registrar la auditoría');
    }
  }

  /** Registro de acceso con navegador/SO derivados del User-Agent. */
  async recordLoginAttempt(data: Prisma.LoginAttemptUncheckedCreateInput): Promise<void> {
    const parsed = parseUserAgent(data.userAgent ?? null);
    try {
      await this.prisma.loginAttempt.create({
        data: {
          ...data,
          browser: data.browser ?? parsed.browser,
          os: data.os ?? parsed.os,
        },
      });
    } catch {
      this.logger.warn('No se pudo registrar el intento de acceso');
    }
  }

  async query(query: AuditQueryDto): Promise<{
    items: AuditEventItem[];
    pagination: {
      page: number;
      pageSize: number;
      total: number;
      totalPages: number;
      hasNextPage: boolean;
    };
    filters: {
      from: string | null;
      to: string | null;
      userId: string | null;
      email: string | null;
      event: string | null;
    };
  }> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const from = query.from ? new Date(query.from) : null;
    const to = query.to ? new Date(query.to) : null;

    if (from && to && from > to) {
      throw new BadRequestException('El rango de fechas no es válido');
    }

    const createdAt: Prisma.DateTimeFilter = {};
    if (from) createdAt.gte = from;
    if (to) createdAt.lte = to;

    const loginWhere: Prisma.LoginAttemptWhereInput = {};
    const auditWhere: Prisma.AuditLogWhereInput = {};

    if (from || to) {
      loginWhere.createdAt = createdAt;
      auditWhere.createdAt = createdAt;
    }

    if (query.userId) {
      loginWhere.userId = query.userId;
      auditWhere.actorId = query.userId;
    }

    if (query.email) {
      const email = query.email.trim();
      loginWhere.OR = [
        { emailAttempted: { contains: email, mode: 'insensitive' } },
        { user: { email: { contains: email, mode: 'insensitive' } } },
      ];
      auditWhere.actor = { email: { contains: email, mode: 'insensitive' } };
    }

    if (query.event) {
      if (LOGIN_EVENTS.has(query.event)) {
        loginWhere.event = query.event as LoginEvent;
      } else {
        // El evento solicitado no pertenece a login_attempts: no devolver accesos.
        loginWhere.id = { in: [] };
      }
      auditWhere.action = query.event;
    }

    const limit = page * pageSize;

    const [loginItems, auditItems, loginTotal, auditTotal] = await Promise.all([
      this.prisma.loginAttempt.findMany({
        where: loginWhere,
        include: {
          user: { select: { id: true, email: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
      this.prisma.auditLog.findMany({
        where: auditWhere,
        include: {
          actor: { select: { id: true, email: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
      this.prisma.loginAttempt.count({ where: loginWhere }),
      this.prisma.auditLog.count({ where: auditWhere }),
    ]);

    const merged: AuditEventItem[] = [
      ...loginItems.map((item) => this.mapLoginAttempt(item)),
      ...auditItems.map((item) => this.mapAuditLog(item)),
    ].sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime());

    const total = loginTotal + auditTotal;
    const items = merged.slice((page - 1) * pageSize, page * pageSize);

    return {
      items,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
        hasNextPage: page * pageSize < total,
      },
      filters: {
        from: from?.toISOString() ?? null,
        to: to?.toISOString() ?? null,
        userId: query.userId ?? null,
        email: query.email ?? null,
        event: query.event ?? null,
      },
    };
  }

  private mapLoginAttempt(
    item: Prisma.LoginAttemptGetPayload<{
      include: { user: { select: { id: true; email: true; firstName: true; lastName: true } } };
    }>,
  ): AuditEventItem {
    const parsed = parseUserAgent(item.userAgent);
    return {
      id: item.id,
      source: 'access',
      event: item.event,
      label: EVENT_LABELS[item.event] ?? item.event,
      direction: loginDirection(item.event),
      success: item.success,
      user: item.user
        ? {
            id: item.user.id,
            email: item.user.email,
            fullName: `${item.user.firstName} ${item.user.lastName}`.trim(),
          }
        : item.emailAttempted
          ? { id: null, email: item.emailAttempted, fullName: null }
          : null,
      ip: item.ipAddress,
      userAgent: item.userAgent,
      browser: item.browser ?? parsed.browser,
      os: item.os ?? parsed.os,
      createdAt: item.createdAt,
      failureReason: item.failureReason,
      entityType: null,
      entityId: null,
      metadata: {
        captchaPassed: item.captchaPassed,
        emailAttempted: item.emailAttempted,
      },
    };
  }

  private mapAuditLog(
    item: Prisma.AuditLogGetPayload<{
      include: { actor: { select: { id: true; email: true; firstName: true; lastName: true } } };
    }>,
  ): AuditEventItem {
    const parsed = parseUserAgent(item.userAgent);
    const metadata = sanitizeMetadata(item.metadata);
    return {
      id: item.id,
      source: 'audit',
      event: item.action,
      label: EVENT_LABELS[item.action] ?? item.action,
      direction: auditDirection(item.action),
      success: !(isRecord(metadata) && metadata.success === false),
      user: item.actor
        ? {
            id: item.actor.id,
            email: item.actor.email,
            fullName: `${item.actor.firstName} ${item.actor.lastName}`.trim(),
          }
        : null,
      ip: item.ipAddress,
      userAgent: item.userAgent,
      browser: parsed.browser,
      os: parsed.os,
      createdAt: item.createdAt,
      failureReason: null,
      entityType: item.entityType,
      entityId: item.entityId,
      metadata,
    };
  }
}

function loginDirection(event: LoginEvent): AuditDirection {
  if (event === LoginEvent.LOGIN_SUCCESS) return 'IN';
  if (event === LoginEvent.LOGOUT) return 'OUT';
  return 'NONE';
}

function auditDirection(action: string): AuditDirection {
  if (OUT_ACTIONS.has(action)) return 'OUT';
  return 'NONE';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Elimina cualquier clave susceptible de contener secretos antes de exponerla. */
function sanitizeMetadata(value: Prisma.JsonValue | null | undefined): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((entry) => sanitizeMetadata(entry));

  const result: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (/password|token|secret|hash|authorization|cookie|api[-_]?key/i.test(key)) {
      continue;
    }
    result[key] = sanitizeMetadata(entry);
  }
  return result;
}

import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { LoginEvent, Prisma } from '@prisma/client';
import {
  fakeVerifyPassword,
  hashPassword,
  verifyPassword,
} from '../../common/security/password';
import {
  generatePasswordResetToken,
  generateRefreshToken,
  hashToken,
} from '../../common/security/tokens';
import type { RequestMeta } from '../../common/security/request-meta';
import { ROLES } from '../../common/rbac.constants';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { MailService, type MailDeliveryResult } from '../mail/mail.service';
import type { ForgotPasswordDto } from './dto/forgot-password.dto';
import type { LoginDto } from './dto/login.dto';
import type { RegisterDto } from './dto/register.dto';
import type { ResetPasswordDto } from './dto/reset-password.dto';
import { CaptchaService } from './captcha.service';
import { RbacService } from './rbac.service';
import type { IssuedSession, PublicUser, UserWithAuth } from './auth.types';
import { userAuthInclude } from './auth.types';

@Injectable()
export class AuthService {
  private readonly genericAuthError = 'Correo o contraseña incorrectos.';
  private readonly genericResetRequestMessage =
    'Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.';
  private readonly genericResetErrorMessage = 'El enlace no es válido o ha expirado.';
  private readonly resetSuccessMessage =
    'Contraseña restablecida correctamente. Inicia sesión con tu nueva contraseña.';

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly captchaService: CaptchaService,
    private readonly rbacService: RbacService,
    private readonly auditService: AuditService,
    private readonly mailService: MailService,
  ) {}

  async register(dto: RegisterDto, meta: RequestMeta): Promise<PublicUser> {
    if (dto.password !== dto.confirmPassword) {
      throw new BadRequestException('Las contraseñas no coinciden');
    }

    await this.verifyCaptcha(dto.captchaToken, dto.captchaText, meta, {
      email: dto.email.trim().toLowerCase(),
    });
    const email = dto.email.trim().toLowerCase();

    const existing = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('El correo ya está registrado');
    }

    const { firstName, lastName } = splitFullName(dto.fullName);
    const passwordHash = await hashPassword(dto.password);
    const role = await this.rbacService.getOrCreateRole(ROLES.CLIENT);

    try {
      const user = await this.prisma.user.create({
        data: {
          email,
          passwordHash,
          firstName,
          lastName,
          status: 'ACTIVE',
          roles: { create: { roleId: role.id } },
        },
        include: userAuthInclude,
      });

      await this.auditService.record({
        actorId: user.id,
        action: 'USER_REGISTERED',
        entityType: 'User',
        entityId: user.id,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
        metadata: { source: 'public_registration', role: ROLES.CLIENT },
      });

      return this.toPublicUser(user);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('El correo ya está registrado');
      }
      throw error;
    }
  }

  async login(dto: LoginDto, meta: RequestMeta): Promise<IssuedSession> {
    const email = dto.email.trim().toLowerCase();
    const captchaPassed = await this.verifyCaptcha(dto.captchaToken, dto.captchaText, meta, {
      email,
    });

    const user = await this.prisma.user.findUnique({
      where: { email },
      include: userAuthInclude,
    });

    if (!user || user.deletedAt) {
      await fakeVerifyPassword(dto.password);
      await this.auditService.recordLoginAttempt({
        userId: user?.id,
        emailAttempted: email,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
        event: LoginEvent.LOGIN_FAILED,
        success: false,
        failureReason: 'INVALID_CREDENTIALS',
        captchaPassed,
      });
      throw new UnauthorizedException(this.genericAuthError);
    }

    if (user.status !== 'ACTIVE') {
      await this.auditService.recordLoginAttempt({
        userId: user.id,
        emailAttempted: email,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
        event: LoginEvent.LOGIN_FAILED,
        success: false,
        failureReason: 'ACCOUNT_NOT_ACTIVE',
        captchaPassed,
      });
      throw new UnauthorizedException(this.genericAuthError);
    }

    const now = new Date();
    if (user.lockedUntil && user.lockedUntil > now) {
      await this.auditService.recordLoginAttempt({
        userId: user.id,
        emailAttempted: email,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
        event: LoginEvent.ACCOUNT_LOCKED,
        success: false,
        failureReason: 'ACCOUNT_LOCKED',
        captchaPassed,
      });
      throw new UnauthorizedException(this.genericAuthError);
    }

    if (user.lockedUntil && user.lockedUntil <= now) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: { failedLoginAttempts: 0, lockedUntil: null },
      });
      await this.auditService.recordLoginAttempt({
        userId: user.id,
        emailAttempted: email,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
        event: LoginEvent.ACCOUNT_UNLOCKED,
        success: true,
        captchaPassed,
      });
      await this.auditService.record({
        actorId: user.id,
        action: 'ACCOUNT_UNLOCKED',
        entityType: 'User',
        entityId: user.id,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
        metadata: { reason: 'LOCK_EXPIRED' },
      });
    }

    const validPassword = await verifyPassword(user.passwordHash, dto.password);
    if (!validPassword) {
      const updated = await this.prisma.user.update({
        where: { id: user.id },
        data: { failedLoginAttempts: { increment: 1 } },
        select: { failedLoginAttempts: true },
      });

      const maxAttempts = this.intConfig('AUTH_MAX_LOGIN_ATTEMPTS', 3, 1, 20);
      const shouldLock = updated.failedLoginAttempts >= maxAttempts;
      if (shouldLock) {
        const lockMinutes = this.intConfig('AUTH_LOCK_MINUTES', 15, 1, 1440);
        await this.prisma.user.update({
          where: { id: user.id },
          data: { lockedUntil: new Date(now.getTime() + lockMinutes * 60_000) },
        });
        await this.auditService.record({
          actorId: user.id,
          action: 'ACCOUNT_LOCKED',
          entityType: 'User',
          entityId: user.id,
          ipAddress: meta.ip,
          userAgent: meta.userAgent,
          metadata: { failedLoginAttempts: updated.failedLoginAttempts, lockMinutes },
        });
      }

      await this.auditService.recordLoginAttempt({
        userId: user.id,
        emailAttempted: email,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
        event: shouldLock ? LoginEvent.ACCOUNT_LOCKED : LoginEvent.LOGIN_FAILED,
        success: false,
        failureReason: shouldLock ? 'ACCOUNT_LOCKED' : 'INVALID_CREDENTIALS',
        captchaPassed,
      });
      throw new UnauthorizedException(this.genericAuthError);
    }

    const authenticatedUser = await this.prisma.user.update({
      where: { id: user.id },
      data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: now },
      include: userAuthInclude,
    });

    await this.auditService.recordLoginAttempt({
      userId: user.id,
      emailAttempted: email,
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
      event: LoginEvent.LOGIN_SUCCESS,
      success: true,
      captchaPassed,
    });

    return this.buildSession(authenticatedUser, meta);
  }

  async refresh(rawToken: string | undefined, meta: RequestMeta): Promise<IssuedSession> {
    if (!rawToken) {
      throw new UnauthorizedException('Sesión no válida');
    }

    const tokenHash = hashToken(rawToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: { include: userAuthInclude } },
    });

    if (!stored) {
      throw new UnauthorizedException('Sesión no válida');
    }

    const now = new Date();

    // Reutilización de un token ya rotado: se revocan todas las sesiones.
    if (stored.revokedAt) {
      const revoked = await this.prisma.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: now, revokedByIp: meta.ip },
      });
      await this.auditService.record({
        actorId: stored.userId,
        action: 'SESSION_REUSE_DETECTED',
        entityType: 'Session',
        entityId: stored.id,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
        metadata: { revokedSessions: revoked.count },
      });
      throw new UnauthorizedException('Sesión no válida');
    }

    if (stored.expiresAt <= now) {
      await this.prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: now, revokedByIp: meta.ip },
      });
      await this.auditService.record({
        actorId: stored.userId,
        action: 'SESSION_EXPIRED',
        entityType: 'Session',
        entityId: stored.id,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
        metadata: { expiredAt: stored.expiresAt },
      });
      throw new UnauthorizedException('Sesión no válida');
    }

    if (stored.user.deletedAt || stored.user.status !== 'ACTIVE') {
      await this.prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: now, revokedByIp: meta.ip },
      });
      await this.auditService.record({
        actorId: stored.userId,
        action: 'SESSION_INVALIDATED',
        entityType: 'Session',
        entityId: stored.id,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
        metadata: { reason: 'ACCOUNT_NOT_ACTIVE' },
      });
      throw new UnauthorizedException('Sesión no válida');
    }

    const accessToken = await this.signAccessToken(stored.user);
    const { token, expiresAt, data } = this.createRefreshToken(stored.userId, meta);

    await this.prisma.$transaction([
      this.prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: now, revokedByIp: meta.ip },
      }),
      this.prisma.refreshToken.create({ data }),
    ]);

    await this.auditService.record({
      actorId: stored.userId,
      action: 'SESSION_REFRESHED',
      entityType: 'Session',
      entityId: stored.id,
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
      metadata: { rotated: true, expiresAt },
    });

    return {
      user: this.toPublicUser(stored.user),
      accessToken,
      refreshToken: token,
      refreshTokenExpiresAt: expiresAt,
      tokenType: 'Bearer',
    };
  }

  async logout(rawToken: string | undefined, meta: RequestMeta): Promise<void> {
    if (!rawToken) {
      return;
    }

    const tokenHash = hashToken(rawToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      select: { id: true, userId: true, revokedAt: true },
    });

    if (!stored) {
      return;
    }

    if (!stored.revokedAt) {
      await this.prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: new Date(), revokedByIp: meta.ip },
      });
    }

    await this.auditService.recordLoginAttempt({
      userId: stored.userId,
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
      event: LoginEvent.LOGOUT,
      success: true,
      captchaPassed: null,
    });
  }

  /**
   * Solicita un enlace de recuperación. La respuesta es siempre genérica para
   * no revelar si el correo existe. Sin Brevo configurado no se simula el envío:
   * se crea el token (hash) y se registra que el correo no salió.
   */
  async requestPasswordReset(
    dto: ForgotPasswordDto,
    meta: RequestMeta,
  ): Promise<{ message: string }> {
    const email = dto.email.trim().toLowerCase();
    const captchaPassed = await this.verifyCaptcha(dto.captchaToken, dto.captchaText, meta, {
      email,
    });

    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, firstName: true, status: true, deletedAt: true },
    });

    const eligible = Boolean(user && !user.deletedAt && user.status === 'ACTIVE');
    let delivery: MailDeliveryResult | null = null;
    let expiresInMinutes = 0;

    if (user && eligible) {
      expiresInMinutes = this.intConfig('PASSWORD_RESET_TOKEN_TTL_MINUTES', 30, 5, 1440);
      const rawToken = generatePasswordResetToken();
      const tokenHash = hashToken(rawToken);
      const now = new Date();
      const expiresAt = new Date(now.getTime() + expiresInMinutes * 60_000);

      await this.prisma.$transaction([
        // Un solo enlace vigente por usuario.
        this.prisma.passwordResetToken.updateMany({
          where: { userId: user.id, usedAt: null },
          data: { usedAt: now },
        }),
        this.prisma.passwordResetToken.create({
          data: {
            userId: user.id,
            tokenHash,
            expiresAt,
            createdByIp: meta.ip,
            userAgent: meta.userAgent,
          },
        }),
      ]);

      delivery = await this.mailService.sendPasswordResetEmail({
        to: user.email,
        firstName: user.firstName,
        resetUrl: this.buildResetUrl(rawToken),
        expiresInMinutes,
      });

      await this.auditService.record({
        actorId: user.id,
        action: 'PASSWORD_RESET_REQUESTED',
        entityType: 'User',
        entityId: user.id,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
        metadata: {
          emailDelivery: delivery.sent ? 'SENT' : 'NOT_SENT',
          deliveryMode: delivery.mode,
          deliveryReason: delivery.reason ?? null,
          expiresInMinutes,
        },
      });
    }

    await this.auditService.recordLoginAttempt({
      userId: user?.id,
      emailAttempted: email,
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
      event: LoginEvent.PASSWORD_RESET_REQUEST,
      success: eligible,
      failureReason: eligible
        ? null
        : user
          ? 'ACCOUNT_NOT_ACTIVE'
          : 'UNKNOWN_EMAIL',
      captchaPassed,
    });

    return { message: this.genericResetRequestMessage };
  }

  /**
   * Consume el token de un solo uso, actualiza la contraseña con Argon2id y
   * revoca todas las sesiones activas del usuario.
   */
  async resetPassword(dto: ResetPasswordDto, meta: RequestMeta): Promise<{ message: string }> {
    await this.verifyCaptcha(dto.captchaToken, dto.captchaText, meta, {});

    if (dto.password !== dto.confirmPassword) {
      throw new BadRequestException('Las contraseñas no coinciden');
    }

    const tokenHash = hashToken(dto.token.trim());
    const stored = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: {
        user: { select: { id: true, email: true, status: true, deletedAt: true } },
      },
    });

    if (!stored) {
      // Sin token identificable no hay usuario que auditar; se evita ruido.
      throw new BadRequestException(this.genericResetErrorMessage);
    }

    const now = new Date();
    const valid =
      !stored.usedAt &&
      stored.expiresAt > now &&
      stored.user.status === 'ACTIVE' &&
      !stored.user.deletedAt;

    if (!valid) {
      await this.auditService.recordLoginAttempt({
        userId: stored.userId,
        emailAttempted: stored.user.email,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
        event: LoginEvent.PASSWORD_RESET_SUCCESS,
        success: false,
        failureReason: 'INVALID_OR_EXPIRED_TOKEN',
        captchaPassed: true,
      });
      throw new BadRequestException(this.genericResetErrorMessage);
    }

    const passwordHash = await hashPassword(dto.password);

    const sessionsRevoked = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.passwordResetToken.updateMany({
        where: { id: stored.id, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      });
      if (claimed.count !== 1) {
        throw new BadRequestException(this.genericResetErrorMessage);
      }

      await tx.user.update({
        where: { id: stored.userId },
        data: {
          passwordHash,
          passwordChangedAt: now,
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      });

      // Cualquier otro enlace pendiente deja de ser válido.
      await tx.passwordResetToken.updateMany({
        where: { userId: stored.userId, usedAt: null, id: { not: stored.id } },
        data: { usedAt: now },
      });

      const revoked = await tx.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: now, revokedByIp: meta.ip },
      });

      return revoked.count;
    }, { maxWait: 15000, timeout: 20000 });

    await this.auditService.recordLoginAttempt({
      userId: stored.userId,
      emailAttempted: stored.user.email,
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
      event: LoginEvent.PASSWORD_RESET_SUCCESS,
      success: true,
      captchaPassed: true,
    });

    await this.auditService.record({
      actorId: stored.userId,
      action: 'PASSWORD_RESET_COMPLETED',
      entityType: 'User',
      entityId: stored.userId,
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
      metadata: { sessionsRevoked, passwordAlgorithm: 'argon2id' },
    });

    return { message: this.resetSuccessMessage };
  }

  async me(userId: string): Promise<PublicUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: userAuthInclude,
    });
    if (!user || user.deletedAt) {
      throw new UnauthorizedException('Sesión no válida');
    }
    return this.toPublicUser(user);
  }

  /**
   * Valida el CAPTCHA visual en todos los flujos (también en desarrollo).
   * Si falla, registra el intento en `login_attempts` con `captchaPassed: false`
   * y propaga el `400 Bad Request` con el mensaje en español del servicio.
   */
  private async verifyCaptcha(
    captchaToken: string,
    captchaText: string,
    meta: RequestMeta,
    context: { email?: string; userId?: string },
  ): Promise<true> {
    try {
      this.captchaService.verify(captchaToken, captchaText);
      return true;
    } catch (error) {
      await this.auditService.recordLoginAttempt({
        userId: context.userId,
        emailAttempted: context.email,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
        event: LoginEvent.CAPTCHA_FAILED,
        success: false,
        failureReason: 'CAPTCHA_FAILED',
        captchaPassed: false,
      });
      throw error;
    }
  }

  private async buildSession(user: UserWithAuth, meta: RequestMeta): Promise<IssuedSession> {
    const accessToken = await this.signAccessToken(user);
    const { token, expiresAt, data } = this.createRefreshToken(user.id, meta);
    await this.prisma.refreshToken.create({ data });

    return {
      user: this.toPublicUser(user),
      accessToken,
      refreshToken: token,
      refreshTokenExpiresAt: expiresAt,
      tokenType: 'Bearer',
    };
  }

  private signAccessToken(user: UserWithAuth): Promise<string> {
    return this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      roles: this.roleNames(user),
      permissions: this.permissionCodes(user),
      type: 'access',
    });
  }

  private createRefreshToken(
    userId: string,
    meta: RequestMeta,
  ): { token: string; expiresAt: Date; data: Prisma.RefreshTokenUncheckedCreateInput } {
    const token = generateRefreshToken();
    const ttlDays = this.intConfig('REFRESH_TOKEN_TTL_DAYS', 7, 1, 90);
    const expiresAt = new Date(Date.now() + ttlDays * 86_400_000);
    return {
      token,
      expiresAt,
      data: {
        userId,
        tokenHash: hashToken(token),
        expiresAt,
        createdByIp: meta.ip,
        userAgent: meta.userAgent,
      },
    };
  }

  private buildResetUrl(rawToken: string): string {
    const base = this.configService.get<string>('FRONTEND_URL')?.trim() || 'http://localhost:5173';
    return `${base.replace(/\/+$/, '')}/restablecer-password?token=${encodeURIComponent(rawToken)}`;
  }

  private roleNames(user: UserWithAuth): string[] {
    return [
      ...new Set(
        user.roles.filter((userRole) => userRole.role.isActive).map((userRole) => userRole.role.name),
      ),
    ];
  }

  private permissionCodes(user: UserWithAuth): string[] {
    const permissions = new Set<string>();
    for (const userRole of user.roles) {
      if (!userRole.role.isActive) {
        continue;
      }
      for (const rolePermission of userRole.role.permissions) {
        permissions.add(rolePermission.permission.code);
      }
    }
    return [...permissions];
  }

  private toPublicUser(user: UserWithAuth): PublicUser {
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      fullName: `${user.firstName} ${user.lastName}`.trim(),
      phone: user.phone,
      avatarUrl: user.avatarUrl,
      status: user.status,
      roles: this.roleNames(user),
      permissions: this.permissionCodes(user),
      emailVerifiedAt: user.emailVerifiedAt,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
    };
  }

  private intConfig(key: string, fallback: number, min: number, max: number): number {
    const value = Number(this.configService.get<string>(key));
    if (!Number.isFinite(value)) {
      return fallback;
    }
    return Math.min(max, Math.max(min, Math.trunc(value)));
  }
}

function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/);
  const firstName = (parts.shift() ?? '').slice(0, 80);
  const lastName = parts.join(' ').slice(0, 80) || firstName;
  return { firstName, lastName };
}

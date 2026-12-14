import { Body, Controller, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { getRequestMeta } from '../../common/security/request-meta';
import type { AuthUser } from '../../common/types/auth-user';
import { buildRefreshCookieOptions, REFRESH_COOKIE_NAME } from './auth.cookie';
import { AuthService } from './auth.service';
import { CaptchaService } from './captcha.service';
import { CaptchaChallengeDto } from './dto/captcha.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly captchaService: CaptchaService,
    private readonly configService: ConfigService,
  ) {}

  @Public()
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  @Get('captcha')
  @ApiOperation({
    summary: 'Genera un CAPTCHA visual',
    description:
      'Devuelve un token firmado, la imagen SVG del código y su vigencia. El token debe enviarse junto al texto en login, registro y recuperación de contraseña.',
  })
  @ApiOkResponse({ type: CaptchaChallengeDto })
  captcha() {
    return this.captchaService.createChallenge();
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('register')
  @HttpCode(201)
  @ApiOperation({ summary: 'Registra un usuario con rol Cliente' })
  async register(@Body() dto: RegisterDto, @Req() req: Request) {
    const user = await this.authService.register(dto, getRequestMeta(req));
    return { message: 'Usuario registrado correctamente', user };
  }

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Inicia sesión y emite access token + refresh token HttpOnly' })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.authService.login(dto, getRequestMeta(req));
    res.cookie(
      REFRESH_COOKIE_NAME,
      session.refreshToken,
      buildRefreshCookieOptions(this.configService, session.refreshTokenExpiresAt),
    );
    return {
      user: session.user,
      accessToken: session.accessToken,
      tokenType: session.tokenType,
    };
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({ summary: 'Rota el refresh token y emite un nuevo access token' })
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    const session = await this.authService.refresh(rawToken, getRequestMeta(req));
    res.cookie(
      REFRESH_COOKIE_NAME,
      session.refreshToken,
      buildRefreshCookieOptions(this.configService, session.refreshTokenExpiresAt),
    );
    return {
      user: session.user,
      accessToken: session.accessToken,
      tokenType: session.tokenType,
    };
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('forgot-password')
  @HttpCode(200)
  @ApiOperation({ summary: 'Solicita un enlace de recuperación de contraseña' })
  async forgotPassword(@Body() dto: ForgotPasswordDto, @Req() req: Request) {
    return this.authService.requestPasswordReset(dto, getRequestMeta(req));
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('reset-password')
  @HttpCode(200)
  @ApiOperation({ summary: 'Consume el token de recuperación y cambia la contraseña' })
  async resetPassword(@Body() dto: ResetPasswordDto, @Req() req: Request) {
    return this.authService.resetPassword(dto, getRequestMeta(req));
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('logout')
  @HttpCode(200)
  @ApiOperation({ summary: 'Cierra la sesión y revoca el refresh token' })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    await this.authService.logout(rawToken, getRequestMeta(req));
    res.clearCookie(REFRESH_COOKIE_NAME, buildRefreshCookieOptions(this.configService));
    return { message: 'Sesión cerrada correctamente' };
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Devuelve el usuario autenticado y sus roles/permisos' })
  async me(@CurrentUser() user: AuthUser) {
    return { user: await this.authService.me(user.id) };
  }
}

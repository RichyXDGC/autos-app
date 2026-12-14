import type { CookieOptions } from 'express';
import { ConfigService } from '@nestjs/config';

export const REFRESH_COOKIE_NAME = 'autos_refresh_token';

/**
 * Cookie HttpOnly para el refresh token.
 *
 * - `SameSite=lax` funciona cuando frontend y API comparten sitio: proxy de
 *   Vite en desarrollo, Nginx en Docker y el rewrite `/api/*` de Vercel hacia
 *   Render (el navegador solo ve el dominio del frontend, así que Safari/iOS
 *   no la bloquea como cookie de terceros).
 * - `SameSite=none` es obligatorio si el frontend llama directamente a otro
 *   dominio (por ejemplo `VITE_API_URL=https://autos-api.onrender.com/api`).
 *   En ese caso el navegador la trata como cookie de terceros y Safari puede
 *   descartarla; por eso se recomienda el proxy de Vercel.
 * - En producción la cookie siempre es `Secure`. Como el TLS termina en el
 *   proxy, el proceso recibe HTTP interno: `trust proxy` está activo en
 *   `main.ts` para que Express reconozca la petición como segura.
 * - El `path=/api/auth` limita el envío a las rutas de autenticación; el
 *   rewrite de Vercel debe preservar ese prefijo.
 */
export function buildRefreshCookieOptions(
  configService: ConfigService,
  expires?: Date,
): CookieOptions {
  const nodeEnv = configService.get<string>('NODE_ENV') ?? 'development';
  const configured = (configService.get<string>('COOKIE_SAME_SITE') ?? 'lax').toLowerCase();
  const sameSite = configured === 'none' ? 'none' : configured === 'strict' ? 'strict' : 'lax';
  const secure =
    configService.get<string>('COOKIE_SECURE') === 'true' ||
    nodeEnv === 'production' ||
    sameSite === 'none';

  return {
    httpOnly: true,
    secure,
    sameSite,
    path: '/api/auth',
    ...(expires ? { expires } : {}),
  };
}

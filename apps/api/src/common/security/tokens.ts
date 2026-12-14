import { createHash, randomBytes } from 'node:crypto';

/** Genera un token opaco de alta entropía (no se guarda en claro). */
export function generateOpaqueToken(): string {
  return randomBytes(48).toString('base64url');
}

/** Alias semántico para el token de recuperación de contraseña. */
export function generatePasswordResetToken(): string {
  return generateOpaqueToken();
}

/** Genera un refresh token opaco de alta entropía (no se guarda en claro). */
export function generateRefreshToken(): string {
  return generateOpaqueToken();
}

/**
 * Hash determinista para tokens de alta entropía. No se usa Argon2 aquí
 * porque el token ya es aleatorio; SHA-256 es suficiente para almacenarlo.
 */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

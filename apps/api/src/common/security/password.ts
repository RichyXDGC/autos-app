import { argon2id, hash, verify } from 'argon2';
import type { HashOptions } from 'argon2';

/**
 * Parámetros Argon2id alineados con la recomendación OWASP:
 * 19 MiB de memoria, 2 iteraciones y 1 hilo.
 */
const ARGON2_OPTIONS: HashOptions = {
  type: argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

export function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2_OPTIONS);
}

export async function verifyPassword(hashString: string, password: string): Promise<boolean> {
  try {
    return await verify(hashString, password);
  } catch {
    return false;
  }
}

/**
 * Verificación de relleno para usuarios inexistentes. Evita que el tiempo de
 * respuesta revele si un correo está registrado.
 */
let dummyHashPromise: Promise<string> | null = null;

export async function fakeVerifyPassword(password: string): Promise<void> {
  dummyHashPromise ??= hashPassword('tiempo-constante-usuario-inexistente');
  await verifyPassword(await dummyHashPromise, password);
}

import { randomBytes } from 'node:crypto';

/**
 * Convierte texto libre en un slug ASCII seguro para URLs.
 * Elimina acentos, espacios y caracteres especiales.
 */
export function slugify(value: string, maxLength = 80): string {
  const normalized = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  if (!normalized) {
    return `item-${randomSuffix(4)}`;
  }

  return normalized.slice(0, maxLength).replace(/-+$/g, '');
}

/** Sufijo aleatorio corto para garantizar unicidad de slugs generados. */
export function randomSuffix(length = 3): string {
  return randomBytes(Math.max(1, length)).toString('hex');
}

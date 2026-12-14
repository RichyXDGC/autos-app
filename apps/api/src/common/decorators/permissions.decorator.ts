import { SetMetadata } from '@nestjs/common';

export const PERMISSIONS_KEY = 'permissions';

/** Exige que el usuario posea todos los permisos indicados. */
export const Permissions = (...permissions: string[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

/** Alias descriptivo equivalente a `@Permissions(...)`. */
export const RequirePermissions = Permissions;

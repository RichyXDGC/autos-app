import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** Marca un endpoint o controlador como público (sin JWT de acceso). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

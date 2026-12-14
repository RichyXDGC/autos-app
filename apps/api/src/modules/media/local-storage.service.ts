import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { basename, join, resolve, sep } from 'node:path';
import type { UploadedImage } from './cloudinary.service';

const MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

/**
 * Almacenamiento local de imágenes para entornos sin Cloudinary.
 * Guarda el archivo bajo `uploads/vehicles` y expone una URL relativa servida
 * por la propia API en `/api/uploads/vehicles/...`. En PostgreSQL solo se
 * persiste la referencia, igual que con Cloudinary.
 */
@Injectable()
export class LocalStorageService {
  private readonly logger = new Logger(LocalStorageService.name);
  private readonly directory: string;
  private readonly urlPrefix = '/api/uploads/vehicles';

  constructor(configService: ConfigService) {
    const configured = (configService.get<string>('LOCAL_UPLOAD_DIR') ?? '').trim();
    // `__dirname` apunta a src/... en desarrollo y a dist/... en producción;
    // subir tres niveles deja siempre `apps/api/uploads/vehicles`.
    this.directory =
      configured || join(__dirname, '..', '..', '..', 'uploads', 'vehicles');
  }

  async save(file: UploadedImage): Promise<{ url: string }> {
    const extension = MIME_EXTENSIONS[file.mimetype];
    if (!extension) {
      throw new BadRequestException('Formato no permitido. Usa JPEG, PNG, WEBP o AVIF');
    }

    await mkdir(this.directory, { recursive: true });
    const filename = `${Date.now()}-${randomUUID()}.${extension}`;
    await writeFile(join(this.directory, filename), file.buffer, { flag: 'wx' });

    return { url: `${this.urlPrefix}/${filename}` };
  }

  /** Borra el archivo local asociado a una URL interna. Es best-effort. */
  async remove(url: string): Promise<void> {
    if (!url.startsWith(`${this.urlPrefix}/`)) {
      return;
    }
    const filename = basename(url);
    const target = resolve(this.directory, filename);
    const root = resolve(this.directory) + sep;
    if (!target.startsWith(root)) {
      this.logger.warn('Se ignoró una ruta de imagen local fuera del directorio permitido');
      return;
    }
    try {
      await unlink(target);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        this.logger.warn('No se pudo eliminar la imagen local');
      }
    }
  }
}

import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';

/** Imagen ya validada que llega desde multer (memoria). */
export interface UploadedImage {
  buffer: Buffer;
  mimetype: string;
  size: number;
  originalname: string;
}

export interface CloudinaryUploadResult {
  url: string;
  publicId: string;
  width: number | null;
  height: number | null;
  format: string | null;
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

type SignatureCheck = (buffer: Buffer) => boolean;

/**
 * Formatos permitidos y comprobación de "magic bytes". Se excluye SVG a
 * propósito por ser un vector habitual de XSS almacenado.
 */
const ALLOWED_TYPES = new Map<string, SignatureCheck>([
  [
    'image/jpeg',
    (buffer) =>
      buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
  ],
  [
    'image/png',
    (buffer) =>
      buffer.length > 8 &&
      buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  ],
  [
    'image/webp',
    (buffer) =>
      buffer.length > 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP',
  ],
  [
    'image/avif',
    (buffer) =>
      buffer.length > 12 &&
      buffer.subarray(4, 8).toString('ascii') === 'ftyp' &&
      ['avif', 'avis'].includes(buffer.subarray(8, 12).toString('ascii')),
  ],
]);

@Injectable()
export class CloudinaryService {
  private readonly logger = new Logger(CloudinaryService.name);
  private readonly cloudName: string;
  private readonly apiKey: string;
  private readonly apiSecret: string;
  private readonly folder: string;

  constructor(configService: ConfigService) {
    this.cloudName = (configService.get<string>('CLOUDINARY_CLOUD_NAME') ?? '').trim();
    this.apiKey = (configService.get<string>('CLOUDINARY_API_KEY') ?? '').trim();
    this.apiSecret = (configService.get<string>('CLOUDINARY_API_SECRET') ?? '').trim();
    this.folder = (configService.get<string>('CLOUDINARY_FOLDER') ?? 'autos-app/vehicles').trim();
  }

  isConfigured(): boolean {
    return Boolean(this.cloudName && this.apiKey && this.apiSecret);
  }

  /** Valida tipo, tamaño y contenido real del archivo antes de subirlo. */
  validateImage(file: UploadedImage | undefined): asserts file is UploadedImage {
    if (!file || !file.buffer?.length) {
      throw new BadRequestException('El archivo de imagen es obligatorio');
    }
    if (file.size > MAX_IMAGE_BYTES) {
      throw new BadRequestException('La imagen supera el tamaño máximo de 5 MB');
    }
    const check = ALLOWED_TYPES.get(file.mimetype);
    if (!check) {
      throw new BadRequestException('Formato no permitido. Usa JPEG, PNG, WEBP o AVIF');
    }
    if (!check(file.buffer)) {
      throw new BadRequestException('El contenido del archivo no corresponde a una imagen válida');
    }
  }

  async upload(file: UploadedImage): Promise<CloudinaryUploadResult> {
    if (!this.isConfigured()) {
      throw new ServiceUnavailableException({
        statusCode: 503,
        code: 'CLOUDINARY_NOT_CONFIGURED',
        message:
          'El almacenamiento de imágenes no está configurado. Define CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY y CLOUDINARY_API_SECRET.',
      });
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const params: Record<string, string | number> = {
      folder: this.folder,
      timestamp,
    };
    const signature = this.sign(params);

    const form = new FormData();
    const extension = file.originalname.split('.').pop()?.toLowerCase() ?? 'jpg';
    const safeName = `vehicle-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension.replace(/[^a-z0-9]/g, '')}`;
    form.append('file', new Blob([new Uint8Array(file.buffer)], { type: file.mimetype }), safeName);
    form.append('api_key', this.apiKey);
    form.append('timestamp', String(timestamp));
    form.append('folder', this.folder);
    form.append('signature', signature);

    let response: Response;
    try {
      response = await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(this.cloudName)}/image/upload`,
        { method: 'POST', body: form, signal: AbortSignal.timeout(20_000) },
      );
    } catch {
      this.logger.warn('No se pudo contactar con Cloudinary');
      throw new BadGatewayException('No se pudo subir la imagen al almacenamiento en la nube');
    }

    const payload = (await response.json().catch(() => null)) as Record<string, unknown> | null;
    if (!response.ok) {
      this.logger.warn(`Cloudinary respondió ${response.status}`);
      throw new BadGatewayException('No se pudo subir la imagen al almacenamiento en la nube');
    }
    if (
      !payload ||
      typeof payload.secure_url !== 'string' ||
      typeof payload.public_id !== 'string'
    ) {
      throw new BadGatewayException('Respuesta inválida del almacenamiento de imágenes');
    }

    return {
      url: payload.secure_url,
      publicId: payload.public_id,
      width: typeof payload.width === 'number' ? payload.width : null,
      height: typeof payload.height === 'number' ? payload.height : null,
      format: typeof payload.format === 'string' ? payload.format : null,
    };
  }

  /** Elimina el asset remoto. Es best-effort: un fallo no rompe la operación. */
  async destroy(publicId: string | null): Promise<void> {
    if (!publicId || !this.isConfigured()) {
      return;
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const params: Record<string, string | number> = { public_id: publicId, timestamp };
    const signature = this.sign(params);

    const form = new FormData();
    form.append('public_id', publicId);
    form.append('api_key', this.apiKey);
    form.append('timestamp', String(timestamp));
    form.append('signature', signature);

    try {
      await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(this.cloudName)}/image/destroy`,
        { method: 'POST', body: form, signal: AbortSignal.timeout(10_000) },
      );
    } catch {
      this.logger.warn('No se pudo eliminar la imagen remota');
    }
  }

  private sign(params: Record<string, string | number>): string {
    const toSign = Object.keys(params)
      .sort()
      .map((key) => `${key}=${params[key]}`)
      .join('&');
    return createHash('sha1').update(`${toSign}${this.apiSecret}`).digest('hex');
  }
}

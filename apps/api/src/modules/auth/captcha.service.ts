import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from 'node:crypto';

/**
 * CAPTCHA visual generado y validado íntegramente en el backend.
 *
 * - El código tiene 5 caracteres alfanuméricos sin caracteres ambiguos
 *   (se excluyen 0, O, 1, I, l).
 * - La imagen es un SVG construido como texto: no depende de fuentes del
 *   sistema operativo ni de librerías nativas, por lo que funciona igual en
 *   Windows, Linux o Docker.
 * - El token es un HMAC-SHA256 con el secreto `CAPTCHA_SECRET` (o
 *   `JWT_ACCESS_SECRET` como respaldo). Incluye el hash del código, un nonce
 *   único y una expiración de 5 minutos.
 * - Cada nonce solo puede canjearse una vez. Los nonces usados se guardan en
 *   memoria y se purgan automáticamente al expirar.
 */

const CAPTCHA_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 5;
const TOKEN_TTL_MS = 5 * 60 * 1000;
const SVG_WIDTH = 220;
const SVG_HEIGHT = 80;
const SVG_PADDING_X = 22;
const SVG_CHAR_STEP = 36;
const COLOR_PALETTE = ['#0f172a', '#1d4ed8', '#b91c1c', '#047857', '#7c3aed', '#c2410c'];
const NOISE_COLORS = ['#94a3b8', '#cbd5e1', '#64748b', '#f59e0b', '#38bdf8', '#a78bfa'];

interface CaptchaPayload {
  /** Versión del formato del token. */
  v: 1;
  /** SHA-256 en hexadecimal del código en mayúsculas. */
  h: string;
  /** Nonce único de un solo uso. */
  n: string;
  /** Expiración en milisegundos desde epoch. */
  exp: number;
}

export interface CaptchaChallenge {
  captchaToken: string;
  imageDataUrl: string;
  expiresInSeconds: number;
}

@Injectable()
export class CaptchaService {
  /** nonce -> expiración (epoch ms). Se purga al crear/validar. */
  private readonly usedNonces = new Map<string, number>();

  constructor(private readonly configService: ConfigService) {}

  private get secret(): string {
    const secret =
      this.configService.get<string>('CAPTCHA_SECRET')?.trim() ||
      this.configService.get<string>('JWT_ACCESS_SECRET')?.trim();

    if (!secret) {
      throw new Error('CAPTCHA_SECRET o JWT_ACCESS_SECRET no está configurada');
    }
    return secret;
  }

  createChallenge(): CaptchaChallenge {
    this.pruneUsedNonces();

    const code = this.generateCode();
    const expiresAt = Date.now() + TOKEN_TTL_MS;
    const payload: CaptchaPayload = {
      v: 1,
      h: this.hashCode(code),
      n: randomBytes(12).toString('hex'),
      exp: expiresAt,
    };

    return {
      captchaToken: this.signPayload(payload),
      imageDataUrl: `data:image/svg+xml;base64,${Buffer.from(this.buildSvg(code), 'utf8').toString('base64')}`,
      expiresInSeconds: Math.floor(TOKEN_TTL_MS / 1000),
    };
  }

  /** Valida token + texto. Lanza `BadRequestException` con mensaje en español. */
  verify(captchaToken: string | undefined, captchaText: string | undefined): void {
    this.pruneUsedNonces();

    if (!captchaToken || !captchaText) {
      throw new BadRequestException('Debes completar el CAPTCHA para continuar');
    }

    const payload = this.verifySignature(captchaToken);
    const now = Date.now();

    if (payload.exp <= now) {
      throw new BadRequestException('El CAPTCHA ha expirado. Solicita uno nuevo');
    }

    if (this.usedNonces.has(payload.n)) {
      throw new BadRequestException('El CAPTCHA ya fue utilizado. Solicita uno nuevo');
    }

    const expectedHash = Buffer.from(payload.h, 'hex');
    const receivedHash = Buffer.from(this.hashCode(captchaText), 'hex');

    if (
      expectedHash.length !== receivedHash.length ||
      !timingSafeEqual(expectedHash, receivedHash)
    ) {
      throw new BadRequestException('El código del CAPTCHA no es correcto');
    }

    // Canjeado: el mismo token ya no puede volver a usarse.
    this.usedNonces.set(payload.n, payload.exp);
  }

  private generateCode(): string {
    let code = '';
    for (let index = 0; index < CODE_LENGTH; index += 1) {
      code += CAPTCHA_ALPHABET[randomInt(0, CAPTCHA_ALPHABET.length)];
    }
    return code;
  }

  private hashCode(value: string): string {
    return createHash('sha256').update(value.trim().toUpperCase(), 'utf8').digest('hex');
  }

  private signPayload(payload: CaptchaPayload): string {
    const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const signature = createHmac('sha256', this.secret).update(body).digest('base64url');
    return `${body}.${signature}`;
  }

  private verifySignature(token: string): CaptchaPayload {
    const [body, signature] = token.split('.');
    if (!body || !signature) {
      throw new BadRequestException('El CAPTCHA no es válido. Solicita uno nuevo');
    }

    const expected = createHmac('sha256', this.secret).update(body).digest();
    const provided = Buffer.from(signature, 'base64url');

    if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
      throw new BadRequestException('El CAPTCHA no es válido. Solicita uno nuevo');
    }

    let payload: CaptchaPayload;
    try {
      payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as CaptchaPayload;
    } catch {
      throw new BadRequestException('El CAPTCHA no es válido. Solicita uno nuevo');
    }

    if (
      payload.v !== 1 ||
      typeof payload.h !== 'string' ||
      typeof payload.n !== 'string' ||
      typeof payload.exp !== 'number'
    ) {
      throw new BadRequestException('El CAPTCHA no es válido. Solicita uno nuevo');
    }

    return payload;
  }

  private pruneUsedNonces(): void {
    const now = Date.now();
    for (const [nonce, expiresAt] of this.usedNonces) {
      if (expiresAt <= now) {
        this.usedNonces.delete(nonce);
      }
    }
  }

  /**
   * Construye el SVG como texto plano. Todos los caracteres del código son
   * alfanuméricos, por lo que no hace falta escapar entidades XML.
   */
  private buildSvg(code: string): string {
    const parts: string[] = [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${SVG_WIDTH}" height="${SVG_HEIGHT}" viewBox="0 0 ${SVG_WIDTH} ${SVG_HEIGHT}" role="img" aria-label="Código CAPTCHA">`,
      '<rect width="100%" height="100%" fill="#f8fafc"/>',
    ];

    // Líneas de ruido detrás del texto.
    for (let index = 0; index < 6; index += 1) {
      parts.push(
        `<line x1="${randomInt(0, SVG_WIDTH)}" y1="${randomInt(0, SVG_HEIGHT)}" x2="${randomInt(0, SVG_WIDTH)}" y2="${randomInt(0, SVG_HEIGHT)}" stroke="${this.pick(NOISE_COLORS)}" stroke-width="${randomInt(1, 3)}" opacity="0.55"/>`,
      );
    }

    // Puntos de ruido.
    for (let index = 0; index < 28; index += 1) {
      parts.push(
        `<circle cx="${randomInt(4, SVG_WIDTH - 4)}" cy="${randomInt(4, SVG_HEIGHT - 4)}" r="${randomInt(1, 3)}" fill="${this.pick(NOISE_COLORS)}" opacity="0.6"/>`,
      );
    }

    // Caracteres con rotación, tamaño, posición y color variables.
    code.split('').forEach((char, index) => {
      const x = SVG_PADDING_X + index * SVG_CHAR_STEP + randomInt(-2, 3);
      const y = SVG_HEIGHT - 22 + randomInt(-6, 7);
      const fontSize = randomInt(30, 40);
      const rotation = randomInt(-22, 23);
      parts.push(
        `<text x="${x}" y="${y}" font-family="Verdana, Geneva, Arial, sans-serif" font-size="${fontSize}" font-weight="700" fill="${this.pick(COLOR_PALETTE)}" transform="rotate(${rotation} ${x} ${y})">${char}</text>`,
      );
    });

    // Ruido por delante para dificultar la lectura automática.
    for (let index = 0; index < 3; index += 1) {
      parts.push(
        `<line x1="${randomInt(0, SVG_WIDTH)}" y1="${randomInt(0, SVG_HEIGHT)}" x2="${randomInt(0, SVG_WIDTH)}" y2="${randomInt(0, SVG_HEIGHT)}" stroke="${this.pick(NOISE_COLORS)}" stroke-width="1" opacity="0.5"/>`,
      );
    }

    parts.push('</svg>');
    return parts.join('');
  }

  private pick<T>(values: readonly T[]): T {
    return values[randomInt(0, values.length)];
  }
}

import { ApiProperty } from '@nestjs/swagger';

/** Respuesta de `GET /api/auth/captcha`. */
export class CaptchaChallengeDto {
  @ApiProperty({
    description: 'Token firmado con HMAC-SHA256 que acredita el desafío emitido.',
    example: 'eyJ2IjoxLCJoIjoiLi4uIiwibiI6Ii4uLiIsImV4cCI6MTcwMDAwMDAwMDAwMH0.firma',
  })
  captchaToken: string;

  @ApiProperty({
    description: 'Imagen SVG del CAPTCHA codificada como data URL.',
    example: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0i...',
  })
  imageDataUrl: string;

  @ApiProperty({
    description: 'Segundos de vigencia del desafío.',
    example: 300,
  })
  expiresInSeconds: number;
}

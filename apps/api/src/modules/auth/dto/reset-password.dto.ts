import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Length, Matches, MaxLength } from 'class-validator';

export class ResetPasswordDto {
  @ApiProperty({
    description: 'Token de recuperación recibido por correo.',
    example: 'YjA3ZmQ0...',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'El token de recuperación es obligatorio' })
  @Length(20, 500, { message: 'El enlace de recuperación no es válido' })
  token: string;

  @ApiProperty({
    description: 'Nueva contraseña: mínimo 8 caracteres, con mayúscula, minúscula y número.',
    example: 'NuevaClave123',
    minLength: 8,
    maxLength: 128,
  })
  @IsString({ message: 'La contraseña es obligatoria' })
  @Length(8, 128, { message: 'La contraseña debe tener entre 8 y 128 caracteres' })
  @Matches(/[a-z]/, { message: 'La contraseña debe incluir al menos una letra minúscula' })
  @Matches(/[A-Z]/, { message: 'La contraseña debe incluir al menos una letra mayúscula' })
  @Matches(/\d/, { message: 'La contraseña debe incluir al menos un número' })
  password: string;

  @ApiProperty({
    description: 'Repetición exacta de la nueva contraseña.',
    example: 'NuevaClave123',
  })
  @IsString({ message: 'La confirmación de contraseña es obligatoria' })
  @MaxLength(128, { message: 'La confirmación de contraseña es demasiado larga' })
  confirmPassword: string;

  @ApiProperty({
    description: 'Token firmado devuelto por GET /api/auth/captcha.',
    example: 'eyJ2IjoxLCJoIjoiLi4uIiwibiI6Ii4uLiIsImV4cCI6MTcwMDAwMDAwMDAwMH0.firma',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'El CAPTCHA es obligatorio' })
  @Length(20, 2048, { message: 'El CAPTCHA es obligatorio' })
  captchaToken: string;

  @ApiProperty({
    description: 'Código de 5 caracteres mostrado en la imagen (no distingue mayúsculas).',
    example: 'A7K2M',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsString({ message: 'Escribe el código del CAPTCHA' })
  @Length(5, 5, { message: 'El código del CAPTCHA debe tener 5 caracteres' })
  captchaText: string;
}

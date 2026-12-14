import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, Length, Matches, MaxLength } from 'class-validator';

export class RegisterDto {
  @ApiProperty({
    description: 'Nombre completo del usuario.',
    example: 'María Pérez',
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value,
  )
  @IsString({ message: 'El nombre completo es obligatorio' })
  @Length(2, 120, { message: 'El nombre completo debe tener entre 2 y 120 caracteres' })
  @Matches(/^[\p{L}\p{M}\s'.-]+$/u, {
    message: 'El nombre completo solo puede contener letras, espacios, apóstrofos, puntos y guiones',
  })
  fullName: string;

  @ApiProperty({
    description: 'Correo electrónico único de la cuenta.',
    example: 'cliente@automarket.bo',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: 'El correo electrónico no es válido' })
  @MaxLength(320, { message: 'El correo electrónico es demasiado largo' })
  email: string;

  @ApiProperty({
    description: 'Contraseña: mínimo 8 caracteres, con mayúscula, minúscula y número.',
    example: 'Cliente123',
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
    description: 'Repetición exacta de la contraseña.',
    example: 'Cliente123',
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

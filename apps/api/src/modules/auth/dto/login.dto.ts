import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, Length, MaxLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({
    description: 'Correo electrónico registrado.',
    example: 'cliente@automarket.bo',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: 'El correo electrónico no es válido' })
  @MaxLength(320)
  email: string;

  @ApiProperty({
    description: 'Contraseña de la cuenta.',
    example: 'Cliente123',
  })
  @IsString({ message: 'La contraseña es obligatoria' })
  @Length(1, 128, { message: 'La contraseña es obligatoria' })
  password: string;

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

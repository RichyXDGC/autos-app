import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import { toBoolean, trimMultiline, trimString, trimToNull } from '../../../common/dto/transforms';

export class CreateBrandDto {
  @ApiProperty({ description: 'Nombre único de la marca.', example: 'Toyota' })
  @Transform(trimString)
  @IsString({ message: 'El nombre de la marca es obligatorio' })
  @Length(1, 80, { message: 'El nombre debe tener entre 1 y 80 caracteres' })
  name: string;

  @ApiPropertyOptional({
    description: 'URL HTTPS del logo de la marca.',
    example: 'https://cdn.automarket.bo/brands/toyota.png',
    nullable: true,
  })
  @IsOptional()
  @Transform(trimToNull)
  @IsString()
  @MaxLength(2048)
  @Matches(/^https:\/\//i, { message: 'El logo debe ser una URL HTTPS' })
  logoUrl?: string | null;

  @ApiPropertyOptional({
    description: 'Descripción comercial de la marca.',
    example: 'Fabricante japonés de automóviles.',
    nullable: true,
  })
  @IsOptional()
  @Transform(trimMultiline)
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @ApiPropertyOptional({ description: 'Indica si la marca está activa.', example: true })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateBrandDto {
  @ApiPropertyOptional({ description: 'Nombre único de la marca.', example: 'Toyota' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @Length(1, 80, { message: 'El nombre debe tener entre 1 y 80 caracteres' })
  name?: string;

  @ApiPropertyOptional({
    description: 'URL HTTPS del logo de la marca.',
    example: 'https://cdn.automarket.bo/brands/toyota.png',
    nullable: true,
  })
  @IsOptional()
  @Transform(trimToNull)
  @IsString()
  @MaxLength(2048)
  @Matches(/^https:\/\//i, { message: 'El logo debe ser una URL HTTPS' })
  logoUrl?: string | null;

  @ApiPropertyOptional({
    description: 'Descripción comercial de la marca.',
    example: 'Fabricante japonés de automóviles.',
    nullable: true,
  })
  @IsOptional()
  @Transform(trimMultiline)
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @ApiPropertyOptional({ description: 'Indica si la marca está activa.', example: true })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  isActive?: boolean;
}

export class BrandQueryDto {
  @ApiPropertyOptional({ description: 'Texto a buscar en el nombre.', example: 'Toy' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(80)
  search?: string;

  @ApiPropertyOptional({
    description: 'Incluye marcas eliminadas lógicamente (solo administración).',
    example: false,
  })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  includeDeleted?: boolean;
}

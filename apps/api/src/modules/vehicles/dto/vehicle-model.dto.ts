import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
} from 'class-validator';
import { toBoolean, trimMultiline, trimString } from '../../../common/dto/transforms';

export class CreateVehicleModelDto {
  @ApiProperty({
    description: 'UUID de la marca a la que pertenece el modelo.',
    example: '3f1c9a2e-8b7d-4c6a-9e5f-1a2b3c4d5e6f',
  })
  @IsUUID('4', { message: 'La marca seleccionada no es válida' })
  brandId: string;

  @ApiProperty({ description: 'Nombre del modelo dentro de la marca.', example: 'Corolla' })
  @Transform(trimString)
  @IsString({ message: 'El nombre del modelo es obligatorio' })
  @Length(1, 100, { message: 'El nombre debe tener entre 1 y 100 caracteres' })
  name: string;

  @ApiPropertyOptional({
    description: 'Descripción del modelo.',
    example: 'Sedán compacto de la gama media.',
    nullable: true,
  })
  @IsOptional()
  @Transform(trimMultiline)
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @ApiPropertyOptional({ description: 'Indica si el modelo está activo.', example: true })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateVehicleModelDto {
  @ApiPropertyOptional({ description: 'Nombre del modelo.', example: 'Corolla' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @Length(1, 100, { message: 'El nombre debe tener entre 1 y 100 caracteres' })
  name?: string;

  @ApiPropertyOptional({
    description: 'Descripción del modelo.',
    example: 'Sedán compacto de la gama media.',
    nullable: true,
  })
  @IsOptional()
  @Transform(trimMultiline)
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @ApiPropertyOptional({ description: 'Indica si el modelo está activo.', example: true })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  isActive?: boolean;
}

export class VehicleModelQueryDto {
  @ApiPropertyOptional({
    description: 'Filtra los modelos por marca.',
    example: '3f1c9a2e-8b7d-4c6a-9e5f-1a2b3c4d5e6f',
  })
  @IsOptional()
  @IsUUID('4')
  brandId?: string;

  @ApiPropertyOptional({ description: 'Texto a buscar en el nombre.', example: 'Cor' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({
    description: 'Incluye modelos eliminados lógicamente (solo administración).',
    example: false,
  })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  includeDeleted?: boolean;
}

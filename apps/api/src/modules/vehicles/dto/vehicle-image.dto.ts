import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type, Transform } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { toBoolean, trimToNull } from '../../../common/dto/transforms';

export class CreateVehicleImageDto {
  @ApiPropertyOptional({
    description: 'Texto alternativo para accesibilidad.',
    example: 'Toyota Corolla 2024 vista frontal',
    nullable: true,
  })
  @IsOptional()
  @Transform(trimToNull)
  @IsString()
  @MaxLength(160)
  altText?: string | null;

  @ApiPropertyOptional({
    description: 'Marca la imagen como principal del vehículo.',
    example: true,
  })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  isPrimary?: boolean;
}

export class UpdateVehicleImageDto {
  @ApiPropertyOptional({
    description: 'Texto alternativo para accesibilidad.',
    example: 'Toyota Corolla 2024 vista lateral',
    nullable: true,
  })
  @IsOptional()
  @Transform(trimToNull)
  @IsString()
  @MaxLength(160)
  altText?: string | null;

  @ApiPropertyOptional({ description: 'Orden de visualización.', example: 1, minimum: 0, maximum: 1000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1000)
  sortOrder?: number;
}

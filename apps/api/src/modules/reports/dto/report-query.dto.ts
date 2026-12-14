import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsISO8601,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { LoginEvent, VehicleStatus } from '@prisma/client';
import { toBoolean } from '../../../common/dto/transforms';

export class ReportVehicleQueryDto {
  @ApiPropertyOptional({
    description: 'Filtra por marca.',
    example: '3f1c9a2e-8b7d-4c6a-9e5f-1a2b3c4d5e6f',
  })
  @IsOptional()
  @IsUUID('4')
  brandId?: string;

  @ApiPropertyOptional({ description: 'Filtra por estado del vehículo.', enum: VehicleStatus })
  @IsOptional()
  @IsEnum(VehicleStatus)
  status?: VehicleStatus;

  @ApiPropertyOptional({
    description: 'Incluye vehículos eliminados lógicamente.',
    example: false,
  })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  includeDeleted?: boolean;

  @ApiPropertyOptional({
    description: 'Fuerza la descarga como adjunto en lugar de visualización inline.',
    example: false,
  })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  download?: boolean;
}

export class ReportAuditQueryDto {
  @ApiPropertyOptional({ description: 'Filtra por tipo de evento de acceso.', enum: LoginEvent })
  @IsOptional()
  @IsEnum(LoginEvent)
  event?: LoginEvent;

  @ApiPropertyOptional({
    description: 'Fecha inicial en formato ISO 8601.',
    example: '2026-01-01T00:00:00.000Z',
  })
  @IsOptional()
  @IsISO8601({ strict: false })
  from?: string;

  @ApiPropertyOptional({
    description: 'Fecha final en formato ISO 8601.',
    example: '2026-12-31T23:59:59.000Z',
  })
  @IsOptional()
  @IsISO8601({ strict: false })
  to?: string;

  @ApiPropertyOptional({
    description: 'Cantidad máxima de registros incluidos (1–500).',
    example: 200,
    minimum: 1,
    maximum: 500,
  })
  @IsOptional()
  @Transform(({ value }) => (value === undefined || value === '' ? undefined : Number(value)))
  @IsInt()
  @Min(1)
  @Max(500)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Fuerza la descarga como adjunto en lugar de visualización inline.',
    example: false,
  })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  download?: boolean;
}

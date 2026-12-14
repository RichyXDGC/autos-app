import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEmail,
  IsISO8601,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Filtros del endpoint administrativo de auditoría.
 * `event` acepta tanto eventos de acceso (`LOGIN_SUCCESS`, `LOGOUT`, ...)
 * como acciones de `audit_logs` (`PASSWORD_RESET_COMPLETED`, ...).
 */
export class AuditQueryDto {
  @ApiPropertyOptional({ description: 'Número de página.', example: 1, minimum: 1, maximum: 200 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  page?: number = 1;

  @ApiPropertyOptional({ description: 'Elementos por página.', example: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number = 20;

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
    description: 'UUID del usuario.',
    example: '3f1c9a2e-8b7d-4c6a-9e5f-1a2b3c4d5e6f',
  })
  @IsOptional()
  @IsUUID()
  userId?: string;

  @ApiPropertyOptional({ description: 'Correo del usuario.', example: 'cliente@automarket.bo' })
  @IsOptional()
  @IsEmail()
  @MaxLength(320)
  email?: string;

  @ApiPropertyOptional({
    description: 'Evento de acceso o acción auditada.',
    example: 'LOGIN_SUCCESS',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  event?: string;
}

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type, Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  BodyType,
  FuelType,
  Transmission,
  VehicleCondition,
  VehicleStatus,
} from '@prisma/client';
import {
  toBoolean,
  trimMultiline,
  trimToNull,
  upperCaseTrim,
} from '../../../common/dto/transforms';

const MIN_YEAR = 1950;
const MAX_YEAR = new Date().getFullYear() + 1;
const VIN_PATTERN = /^[A-HJ-NPR-Z0-9]{17}$/;
const VIN_MESSAGE = 'El VIN debe tener 17 caracteres alfanuméricos (sin I, O ni Q)';

export class CreateVehicleDto {
  @ApiProperty({
    description: 'UUID del modelo de vehículo.',
    example: '3f1c9a2e-8b7d-4c6a-9e5f-1a2b3c4d5e6f',
  })
  @IsUUID('4', { message: 'El modelo seleccionado no es válido' })
  modelId: string;

  @ApiProperty({ description: 'Año del vehículo.', example: 2024, minimum: MIN_YEAR, maximum: MAX_YEAR })
  @Type(() => Number)
  @IsInt({ message: 'El año debe ser un número entero' })
  @Min(MIN_YEAR, { message: `El año debe ser mayor o igual a ${MIN_YEAR}` })
  @Max(MAX_YEAR, { message: `El año no puede ser mayor a ${MAX_YEAR}` })
  year: number;

  @ApiProperty({ description: 'Precio de venta en BOB.', example: 125000.5 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El precio de venta debe ser numérico' })
  @Min(0.01, { message: 'El precio de venta debe ser mayor a 0' })
  price: number;

  @ApiPropertyOptional({
    description: 'Precio de compra en BOB (dato interno).',
    example: 110000,
    nullable: true,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El precio de compra debe ser numérico' })
  @Min(0.01, { message: 'El precio de compra debe ser mayor a 0' })
  purchasePrice?: number | null;

  @ApiPropertyOptional({ description: 'Moneda del precio.', example: 'BOB', enum: ['BOB'] })
  @IsOptional()
  @IsIn(['BOB'], { message: 'La moneda debe ser BOB' })
  currency?: string;

  @ApiProperty({ description: 'Kilometraje del vehículo.', example: 15000, minimum: 0 })
  @Type(() => Number)
  @IsInt({ message: 'El kilometraje debe ser un número entero' })
  @Min(0, { message: 'El kilometraje no puede ser negativo' })
  @Max(2_000_000, { message: 'El kilometraje no es razonable' })
  mileageKm: number;

  @ApiPropertyOptional({ description: 'Condición del vehículo.', enum: VehicleCondition, example: VehicleCondition.USED })
  @IsOptional()
  @IsEnum(VehicleCondition)
  condition?: VehicleCondition;

  @ApiProperty({ description: 'Tipo de carrocería.', enum: BodyType, example: BodyType.SEDAN })
  @IsEnum(BodyType, { message: 'El tipo de vehículo no es válido' })
  bodyType: BodyType;

  @ApiProperty({ description: 'Tipo de combustible.', enum: FuelType, example: FuelType.GASOLINE })
  @IsEnum(FuelType, { message: 'El combustible no es válido' })
  fuelType: FuelType;

  @ApiProperty({ description: 'Tipo de transmisión.', enum: Transmission, example: Transmission.AUTOMATIC })
  @IsEnum(Transmission, { message: 'La transmisión no es válida' })
  transmission: Transmission;

  @ApiPropertyOptional({ description: 'Color del vehículo.', example: 'Blanco perla', nullable: true })
  @IsOptional()
  @Transform(trimToNull)
  @IsString()
  @MaxLength(40)
  color?: string | null;

  @ApiPropertyOptional({ description: 'Número de puertas.', example: 4, minimum: 1, maximum: 9, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(9)
  doors?: number | null;

  @ApiPropertyOptional({ description: 'Número de asientos.', example: 5, minimum: 1, maximum: 60, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(60)
  seats?: number | null;

  @ApiPropertyOptional({ description: 'Cilindraje en cc.', example: 1800, minimum: 50, maximum: 20000, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(50)
  @Max(20_000)
  engineDisplacementCc?: number | null;

  @ApiPropertyOptional({ description: 'Potencia en HP.', example: 140, minimum: 1, maximum: 5000, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5_000)
  powerHp?: number | null;

  @ApiPropertyOptional({
    description: 'VIN de 17 caracteres (sin I, O ni Q).',
    example: 'JTDBR32E720123456',
    nullable: true,
  })
  @IsOptional()
  @Transform(upperCaseTrim)
  @IsString()
  @Matches(VIN_PATTERN, { message: VIN_MESSAGE })
  vin?: string | null;

  @ApiPropertyOptional({
    description: 'Descripción libre del vehículo.',
    example: 'Único dueño, mantenimiento al día.',
    nullable: true,
  })
  @IsOptional()
  @Transform(trimMultiline)
  @IsString()
  @MaxLength(5000)
  description?: string | null;

  @ApiPropertyOptional({ description: 'Estado de publicación.', enum: VehicleStatus, example: VehicleStatus.AVAILABLE })
  @IsOptional()
  @IsEnum(VehicleStatus)
  status?: VehicleStatus;

  @ApiPropertyOptional({ description: 'Destaca el vehículo en el catálogo.', example: true })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  featured?: boolean;
}

export class UpdateVehicleDto {
  @ApiPropertyOptional({
    description: 'UUID del modelo de vehículo.',
    example: '3f1c9a2e-8b7d-4c6a-9e5f-1a2b3c4d5e6f',
  })
  @IsOptional()
  @IsUUID('4', { message: 'El modelo seleccionado no es válido' })
  modelId?: string;

  @ApiPropertyOptional({ description: 'Año del vehículo.', example: 2024, minimum: MIN_YEAR, maximum: MAX_YEAR })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El año debe ser un número entero' })
  @Min(MIN_YEAR, { message: `El año debe ser mayor o igual a ${MIN_YEAR}` })
  @Max(MAX_YEAR, { message: `El año no puede ser mayor a ${MAX_YEAR}` })
  year?: number;

  @ApiPropertyOptional({ description: 'Precio de venta en BOB.', example: 125000.5 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El precio de venta debe ser numérico' })
  @Min(0.01, { message: 'El precio de venta debe ser mayor a 0' })
  price?: number;

  @ApiPropertyOptional({
    description: 'Precio de compra en BOB (dato interno).',
    example: 110000,
    nullable: true,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El precio de compra debe ser numérico' })
  @Min(0.01, { message: 'El precio de compra debe ser mayor a 0' })
  purchasePrice?: number | null;

  @ApiPropertyOptional({ description: 'Moneda del precio.', example: 'BOB', enum: ['BOB'] })
  @IsOptional()
  @IsIn(['BOB'], { message: 'La moneda debe ser BOB' })
  currency?: string;

  @ApiPropertyOptional({ description: 'Kilometraje del vehículo.', example: 15000, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El kilometraje debe ser un número entero' })
  @Min(0, { message: 'El kilometraje no puede ser negativo' })
  @Max(2_000_000, { message: 'El kilometraje no es razonable' })
  mileageKm?: number;

  @ApiPropertyOptional({ description: 'Condición del vehículo.', enum: VehicleCondition, example: VehicleCondition.USED })
  @IsOptional()
  @IsEnum(VehicleCondition)
  condition?: VehicleCondition;

  @ApiPropertyOptional({ description: 'Tipo de carrocería.', enum: BodyType, example: BodyType.SEDAN })
  @IsOptional()
  @IsEnum(BodyType, { message: 'El tipo de vehículo no es válido' })
  bodyType?: BodyType;

  @ApiPropertyOptional({ description: 'Tipo de combustible.', enum: FuelType, example: FuelType.GASOLINE })
  @IsOptional()
  @IsEnum(FuelType, { message: 'El combustible no es válido' })
  fuelType?: FuelType;

  @ApiPropertyOptional({ description: 'Tipo de transmisión.', enum: Transmission, example: Transmission.AUTOMATIC })
  @IsOptional()
  @IsEnum(Transmission, { message: 'La transmisión no es válida' })
  transmission?: Transmission;

  @ApiPropertyOptional({ description: 'Color del vehículo.', example: 'Blanco perla', nullable: true })
  @IsOptional()
  @Transform(trimToNull)
  @IsString()
  @MaxLength(40)
  color?: string | null;

  @ApiPropertyOptional({ description: 'Número de puertas.', example: 4, minimum: 1, maximum: 9, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(9)
  doors?: number | null;

  @ApiPropertyOptional({ description: 'Número de asientos.', example: 5, minimum: 1, maximum: 60, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(60)
  seats?: number | null;

  @ApiPropertyOptional({ description: 'Cilindraje en cc.', example: 1800, minimum: 50, maximum: 20000, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(50)
  @Max(20_000)
  engineDisplacementCc?: number | null;

  @ApiPropertyOptional({ description: 'Potencia en HP.', example: 140, minimum: 1, maximum: 5000, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5_000)
  powerHp?: number | null;

  @ApiPropertyOptional({
    description: 'VIN de 17 caracteres (sin I, O ni Q).',
    example: 'JTDBR32E720123456',
    nullable: true,
  })
  @IsOptional()
  @Transform(upperCaseTrim)
  @IsString()
  @Matches(VIN_PATTERN, { message: VIN_MESSAGE })
  vin?: string | null;

  @ApiPropertyOptional({
    description: 'Descripción libre del vehículo.',
    example: 'Único dueño, mantenimiento al día.',
    nullable: true,
  })
  @IsOptional()
  @Transform(trimMultiline)
  @IsString()
  @MaxLength(5000)
  description?: string | null;

  @ApiPropertyOptional({ description: 'Estado de publicación.', enum: VehicleStatus, example: VehicleStatus.AVAILABLE })
  @IsOptional()
  @IsEnum(VehicleStatus)
  status?: VehicleStatus;

  @ApiPropertyOptional({ description: 'Destaca el vehículo en el catálogo.', example: true })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  featured?: boolean;
}

export class VehicleQueryDto {
  @ApiPropertyOptional({ description: 'Número de página.', example: 1, minimum: 1, maximum: 200 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  page?: number;

  @ApiPropertyOptional({ description: 'Elementos por página.', example: 12, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;

  @ApiPropertyOptional({ description: 'Texto a buscar en marca, modelo o descripción.', example: 'Corolla' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @ApiPropertyOptional({ description: 'Filtra por marca.', example: '3f1c9a2e-8b7d-4c6a-9e5f-1a2b3c4d5e6f' })
  @IsOptional()
  @IsUUID('4')
  brandId?: string;

  @ApiPropertyOptional({ description: 'Filtra por modelo.', example: '3f1c9a2e-8b7d-4c6a-9e5f-1a2b3c4d5e6f' })
  @IsOptional()
  @IsUUID('4')
  modelId?: string;

  @ApiPropertyOptional({ description: 'Precio mínimo en BOB.', example: 50000, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  minPrice?: number;

  @ApiPropertyOptional({ description: 'Precio máximo en BOB.', example: 200000, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  maxPrice?: number;

  @ApiPropertyOptional({ description: 'Año exacto.', example: 2024, minimum: MIN_YEAR, maximum: MAX_YEAR })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(MIN_YEAR)
  @Max(MAX_YEAR)
  year?: number;

  @ApiPropertyOptional({ description: 'Año mínimo.', example: 2020, minimum: MIN_YEAR, maximum: MAX_YEAR })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(MIN_YEAR)
  @Max(MAX_YEAR)
  yearFrom?: number;

  @ApiPropertyOptional({ description: 'Año máximo.', example: 2026, minimum: MIN_YEAR, maximum: MAX_YEAR })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(MIN_YEAR)
  @Max(MAX_YEAR)
  yearTo?: number;

  @ApiPropertyOptional({ description: 'Tipo de carrocería.', enum: BodyType, example: BodyType.SUV })
  @IsOptional()
  @IsEnum(BodyType)
  bodyType?: BodyType;

  @ApiPropertyOptional({ description: 'Tipo de combustible.', enum: FuelType, example: FuelType.GASOLINE })
  @IsOptional()
  @IsEnum(FuelType)
  fuelType?: FuelType;

  @ApiPropertyOptional({ description: 'Tipo de transmisión.', enum: Transmission, example: Transmission.AUTOMATIC })
  @IsOptional()
  @IsEnum(Transmission)
  transmission?: Transmission;

  @ApiPropertyOptional({ description: 'Condición del vehículo.', enum: VehicleCondition, example: VehicleCondition.USED })
  @IsOptional()
  @IsEnum(VehicleCondition)
  condition?: VehicleCondition;

  @ApiPropertyOptional({ description: 'Estado de publicación.', enum: VehicleStatus, example: VehicleStatus.AVAILABLE })
  @IsOptional()
  @IsEnum(VehicleStatus)
  status?: VehicleStatus;

  @ApiPropertyOptional({
    description: 'Criterio de orden.',
    enum: ['price_asc', 'price_desc', 'newest', 'oldest', 'year_desc', 'year_asc', 'featured'],
    example: 'newest',
  })
  @IsOptional()
  @IsIn(['price_asc', 'price_desc', 'newest', 'oldest', 'year_desc', 'year_asc', 'featured'])
  sort?: string;

  @ApiPropertyOptional({ description: 'Solo vehículos destacados.', example: false })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  featured?: boolean;

  @ApiPropertyOptional({
    description: 'Incluye vehículos eliminados lógicamente (solo administración).',
    example: false,
  })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  includeDeleted?: boolean;
}

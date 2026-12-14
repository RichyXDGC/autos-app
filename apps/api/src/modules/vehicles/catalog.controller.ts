import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { BrandsService } from './brands.service';
import { VehicleModelQueryDto } from './dto/vehicle-model.dto';
import { VehicleQueryDto } from './dto/vehicle.dto';
import { VehicleModelsService } from './vehicle-models.service';
import { VehiclesService } from './vehicles.service';

/**
 * Catálogo público. No requiere autenticación y solo expone vehículos
 * AVAILABLE de marcas/modelos activos y no eliminados.
 */
@ApiTags('Catálogo')
@Public()
@Controller('catalog')
export class CatalogController {
  constructor(
    private readonly vehiclesService: VehiclesService,
    private readonly brandsService: BrandsService,
    private readonly modelsService: VehicleModelsService,
  ) {}

  @Get('vehicles')
  @ApiOperation({ summary: 'Lista pública de vehículos disponibles' })
  listVehicles(@Query() query: VehicleQueryDto) {
    return this.vehiclesService.publicList(query);
  }

  @Get('vehicles/:identifier')
  @ApiOperation({ summary: 'Detalle público de un vehículo por UUID o slug' })
  findVehicle(@Param('identifier') identifier: string) {
    return this.vehiclesService.publicFind(identifier);
  }

  @Get('brands')
  @ApiOperation({ summary: 'Lista pública de marcas activas' })
  listBrands() {
    return this.brandsService.publicList();
  }

  @Get('brands/:identifier')
  @ApiOperation({ summary: 'Detalle público de una marca' })
  findBrand(@Param('identifier') identifier: string) {
    return this.brandsService.publicFind(identifier);
  }

  @Get('models')
  @ApiOperation({ summary: 'Lista pública de modelos, filtrable por marca' })
  listModels(@Query() query: VehicleModelQueryDto) {
    return this.modelsService.publicList(query.brandId);
  }

  @Get('filters')
  @ApiOperation({ summary: 'Opciones disponibles para los filtros del catálogo' })
  filters() {
    return this.vehiclesService.publicFilterOptions();
  }
}

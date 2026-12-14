import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { MediaModule } from '../media/media.module';
import { BrandsController } from './brands.controller';
import { BrandsService } from './brands.service';
import { CatalogController } from './catalog.controller';
import { VehicleModelsController } from './vehicle-models.controller';
import { VehicleModelsService } from './vehicle-models.service';
import { VehiclesController } from './vehicles.controller';
import { VehiclesService } from './vehicles.service';

/** CRUD de marcas, modelos, vehículos e imágenes (Cloudinary). */
@Module({
  imports: [AuditModule, MediaModule],
  controllers: [
    BrandsController,
    VehicleModelsController,
    VehiclesController,
    CatalogController,
  ],
  providers: [BrandsService, VehicleModelsService, VehiclesService],
})
export class VehiclesModule {}

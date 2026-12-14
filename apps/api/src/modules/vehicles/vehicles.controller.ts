import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PERMISSIONS, ROLES } from '../../common/rbac.constants';
import { getRequestMeta } from '../../common/security/request-meta';
import type { AuthUser } from '../../common/types/auth-user';
import { CreateVehicleImageDto, UpdateVehicleImageDto } from './dto/vehicle-image.dto';
import { CreateVehicleDto, UpdateVehicleDto, VehicleQueryDto } from './dto/vehicle.dto';
import { VehiclesService } from './vehicles.service';

type MulterImage = {
  buffer: Buffer;
  mimetype: string;
  size: number;
  originalname: string;
};

@ApiTags('Vehículos')
@ApiBearerAuth()
@Controller('vehicles')
export class VehiclesController {
  constructor(private readonly vehiclesService: VehiclesService) {}

  @Get()
  @Roles(ROLES.ADMIN, ROLES.SELLER)
  @ApiOperation({ summary: 'Lista vehículos con filtros y paginación' })
  list(@Query() query: VehicleQueryDto) {
    return this.vehiclesService.list(query);
  }

  @Get(':id')
  @Roles(ROLES.ADMIN, ROLES.SELLER)
  @ApiOperation({ summary: 'Obtiene un vehículo por ID' })
  findOne(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.vehiclesService.findOne(id);
  }

  @Post()
  @Roles(ROLES.ADMIN, ROLES.SELLER)
  @Permissions(PERMISSIONS.VEHICLES_MANAGE)
  @ApiOperation({ summary: 'Registra un vehículo' })
  create(
    @Body() dto: CreateVehicleDto,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.vehiclesService.create(dto, actor.id, getRequestMeta(req));
  }

  @Patch(':id')
  @Roles(ROLES.ADMIN, ROLES.SELLER)
  @Permissions(PERMISSIONS.VEHICLES_MANAGE)
  @ApiOperation({ summary: 'Actualiza un vehículo' })
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateVehicleDto,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.vehiclesService.update(id, dto, actor.id, getRequestMeta(req));
  }

  @Delete(':id')
  @HttpCode(200)
  @Roles(ROLES.ADMIN)
  @Permissions(PERMISSIONS.VEHICLES_MANAGE)
  @ApiOperation({ summary: 'Aplica borrado lógico a un vehículo' })
  remove(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.vehiclesService.remove(id, actor.id, getRequestMeta(req));
  }

  @Post(':id/restore')
  @HttpCode(200)
  @Roles(ROLES.ADMIN)
  @Permissions(PERMISSIONS.VEHICLES_MANAGE)
  @ApiOperation({ summary: 'Restaura un vehículo eliminado lógicamente' })
  restore(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.vehiclesService.restore(id, actor.id, getRequestMeta(req));
  }

  // ------------------------------------------------------------------ Imágenes

  @Get(':id/images')
  @Roles(ROLES.ADMIN, ROLES.SELLER)
  @ApiOperation({ summary: 'Lista las imágenes de un vehículo' })
  listImages(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.vehiclesService.listImages(id);
  }

  @Post(':id/images')
  @Roles(ROLES.ADMIN, ROLES.SELLER)
  @Permissions(PERMISSIONS.VEHICLES_MANAGE)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024, files: 1 } }))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Sube una imagen para un vehículo' })
  addImage(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UploadedFile() file: MulterImage | undefined,
    @Body() dto: CreateVehicleImageDto,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.vehiclesService.addImage(id, file, dto, actor.id, getRequestMeta(req));
  }

  @Patch(':id/images/:imageId/primary')
  @HttpCode(200)
  @Roles(ROLES.ADMIN, ROLES.SELLER)
  @Permissions(PERMISSIONS.VEHICLES_MANAGE)
  @ApiOperation({ summary: 'Marca una imagen como principal' })
  setPrimaryImage(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('imageId', new ParseUUIDPipe()) imageId: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.vehiclesService.setPrimaryImage(id, imageId, actor.id, getRequestMeta(req));
  }

  @Patch(':id/images/:imageId')
  @Roles(ROLES.ADMIN, ROLES.SELLER)
  @Permissions(PERMISSIONS.VEHICLES_MANAGE)
  @ApiOperation({ summary: 'Actualiza los metadatos de una imagen' })
  updateImage(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('imageId', new ParseUUIDPipe()) imageId: string,
    @Body() dto: UpdateVehicleImageDto,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.vehiclesService.updateImage(id, imageId, dto, actor.id, getRequestMeta(req));
  }

  @Delete(':id/images/:imageId')
  @HttpCode(200)
  @Roles(ROLES.ADMIN, ROLES.SELLER)
  @Permissions(PERMISSIONS.VEHICLES_MANAGE)
  @ApiOperation({ summary: 'Elimina una imagen de un vehículo' })
  removeImage(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('imageId', new ParseUUIDPipe()) imageId: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.vehiclesService.removeImage(id, imageId, actor.id, getRequestMeta(req));
  }
}

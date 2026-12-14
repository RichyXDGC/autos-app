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
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PERMISSIONS, ROLES } from '../../common/rbac.constants';
import { getRequestMeta } from '../../common/security/request-meta';
import type { AuthUser } from '../../common/types/auth-user';
import {
  CreateVehicleModelDto,
  UpdateVehicleModelDto,
  VehicleModelQueryDto,
} from './dto/vehicle-model.dto';
import { VehicleModelsService } from './vehicle-models.service';

@ApiTags('Modelos')
@ApiBearerAuth()
@Controller('vehicle-models')
export class VehicleModelsController {
  constructor(private readonly modelsService: VehicleModelsService) {}

  @Get()
  @Roles(ROLES.ADMIN, ROLES.SELLER)
  @ApiOperation({ summary: 'Lista modelos de vehículo' })
  list(@Query() query: VehicleModelQueryDto) {
    return this.modelsService.list(query);
  }

  @Get(':id')
  @Roles(ROLES.ADMIN, ROLES.SELLER)
  @ApiOperation({ summary: 'Obtiene un modelo por ID' })
  findOne(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.modelsService.findOne(id);
  }

  @Post()
  @Roles(ROLES.ADMIN)
  @Permissions(PERMISSIONS.VEHICLES_MANAGE)
  @ApiOperation({ summary: 'Crea un modelo asociado a una marca' })
  create(
    @Body() dto: CreateVehicleModelDto,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.modelsService.create(dto, actor.id, getRequestMeta(req));
  }

  @Patch(':id')
  @Roles(ROLES.ADMIN)
  @Permissions(PERMISSIONS.VEHICLES_MANAGE)
  @ApiOperation({ summary: 'Actualiza un modelo' })
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateVehicleModelDto,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.modelsService.update(id, dto, actor.id, getRequestMeta(req));
  }

  @Delete(':id')
  @HttpCode(200)
  @Roles(ROLES.ADMIN)
  @Permissions(PERMISSIONS.VEHICLES_MANAGE)
  @ApiOperation({ summary: 'Aplica borrado lógico a un modelo' })
  remove(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.modelsService.remove(id, actor.id, getRequestMeta(req));
  }

  @Post(':id/restore')
  @HttpCode(200)
  @Roles(ROLES.ADMIN)
  @Permissions(PERMISSIONS.VEHICLES_MANAGE)
  @ApiOperation({ summary: 'Restaura un modelo eliminado lógicamente' })
  restore(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.modelsService.restore(id, actor.id, getRequestMeta(req));
  }
}

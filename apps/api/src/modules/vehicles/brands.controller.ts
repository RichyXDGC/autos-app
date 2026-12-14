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
import { BrandsService } from './brands.service';
import { BrandQueryDto, CreateBrandDto, UpdateBrandDto } from './dto/brand.dto';

@ApiTags('Marcas')
@ApiBearerAuth()
@Controller('brands')
export class BrandsController {
  constructor(private readonly brandsService: BrandsService) {}

  @Get()
  @Roles(ROLES.ADMIN, ROLES.SELLER)
  @ApiOperation({ summary: 'Lista marcas con filtros y paginación' })
  list(@Query() query: BrandQueryDto) {
    return this.brandsService.list(query);
  }

  @Get(':id')
  @Roles(ROLES.ADMIN, ROLES.SELLER)
  @ApiOperation({ summary: 'Obtiene una marca por ID' })
  findOne(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.brandsService.findOne(id);
  }

  @Post()
  @Roles(ROLES.ADMIN)
  @Permissions(PERMISSIONS.VEHICLES_MANAGE)
  @ApiOperation({ summary: 'Crea una marca' })
  create(
    @Body() dto: CreateBrandDto,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.brandsService.create(dto, actor.id, getRequestMeta(req));
  }

  @Patch(':id')
  @Roles(ROLES.ADMIN)
  @Permissions(PERMISSIONS.VEHICLES_MANAGE)
  @ApiOperation({ summary: 'Actualiza una marca' })
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateBrandDto,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.brandsService.update(id, dto, actor.id, getRequestMeta(req));
  }

  @Delete(':id')
  @HttpCode(200)
  @Roles(ROLES.ADMIN)
  @Permissions(PERMISSIONS.VEHICLES_MANAGE)
  @ApiOperation({ summary: 'Aplica borrado lógico a una marca' })
  remove(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.brandsService.remove(id, actor.id, getRequestMeta(req));
  }

  @Post(':id/restore')
  @HttpCode(200)
  @Roles(ROLES.ADMIN)
  @Permissions(PERMISSIONS.VEHICLES_MANAGE)
  @ApiOperation({ summary: 'Restaura una marca eliminada lógicamente' })
  restore(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.brandsService.restore(id, actor.id, getRequestMeta(req));
  }
}

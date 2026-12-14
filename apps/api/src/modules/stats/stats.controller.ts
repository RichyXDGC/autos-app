import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { ROLES } from '../../common/rbac.constants';
import { StatsService } from './stats.service';

@ApiTags('Estadísticas')
@ApiBearerAuth()
@Controller('stats')
export class StatsController {
  constructor(private readonly statsService: StatsService) {}

  @Get('summary')
  @Roles(ROLES.ADMIN, ROLES.SELLER)
  @ApiOperation({
    summary: 'KPIs del panel y series para gráficos',
    description:
      'Totales de inventario, marcas y usuarios; vehículos por marca y estado; ' +
      'accesos por tipo y actividad de los últimos 7 días.',
  })
  summary() {
    return this.statsService.summary();
  }
}

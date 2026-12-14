import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PERMISSIONS, ROLES } from '../../common/rbac.constants';
import { AuditService } from './audit.service';
import { AuditQueryDto } from './dto/audit-query.dto';

@ApiTags('Auditoría')
@ApiBearerAuth()
@Controller('audit')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  /**
   * Auditoría unificada de accesos y operaciones de seguridad.
   * Solo Administrador con `audit:read`; nunca devuelve tokens, hashes,
   * contraseñas, cookies ni los campos `before`/`after` completos.
   */
  @Get('logs')
  @Roles(ROLES.ADMIN)
  @Permissions(PERMISSIONS.AUDIT_READ)
  @ApiOperation({ summary: 'Consulta accesos y operaciones de seguridad auditadas' })
  logs(@Query() query: AuditQueryDto) {
    return this.auditService.query(query);
  }
}

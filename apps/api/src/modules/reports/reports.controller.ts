import { Controller, Get, Query, Res, StreamableFile } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PERMISSIONS, ROLES } from '../../common/rbac.constants';
import { ReportAuditQueryDto, ReportVehicleQueryDto } from './dto/report-query.dto';
import { ReportsService } from './reports.service';

@ApiTags('Reportes')
@ApiBearerAuth()
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('vehicles/pdf')
  @Roles(ROLES.ADMIN, ROLES.SELLER)
  @Permissions(PERMISSIONS.REPORTS_READ)
  @ApiOperation({
    summary: 'Genera el PDF del inventario de vehículos',
    description:
      'Devuelve `application/pdf` en memoria con encabezado, filtros, resumen ' +
      'y una tabla paginada. Usa `?download=true` para forzar la descarga.',
  })
  @ApiProduces('application/pdf')
  async vehiclesPdf(
    @Query() query: ReportVehicleQueryDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { buffer, filename } = await this.reportsService.vehicleReport(query);
    this.sendPdf(res, buffer, filename, query.download);
    return new StreamableFile(buffer);
  }

  @Get('audit/pdf')
  @Roles(ROLES.ADMIN)
  @Permissions(PERMISSIONS.AUDIT_READ)
  @ApiOperation({
    summary: 'Genera el PDF del historial reciente de accesos',
    description:
      'Incluye usuario/correo, evento, IP, navegador/SO y fecha/hora. ' +
      'Usa `?download=true` para forzar la descarga.',
  })
  @ApiProduces('application/pdf')
  async auditPdf(
    @Query() query: ReportAuditQueryDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { buffer, filename } = await this.reportsService.auditReport(query);
    this.sendPdf(res, buffer, filename, query.download);
    return new StreamableFile(buffer);
  }

  private sendPdf(
    res: Response,
    buffer: Buffer,
    filename: string,
    download: boolean | undefined,
  ): void {
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${filename}"`,
      'Content-Length': String(buffer.length),
      'Cache-Control': 'no-store',
    });
  }
}

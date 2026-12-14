import { Injectable } from '@nestjs/common';
import { LoginEvent, Prisma, VehicleStatus } from '@prisma/client';
import PDFDocument from 'pdfkit';
import { PrismaService } from '../../prisma/prisma.service';
import type { ReportAuditQueryDto, ReportVehicleQueryDto } from './dto/report-query.dto';

const PAGE = { width: 595.28, height: 841.89, margin: 40 };
const CONTENT_WIDTH = PAGE.width - PAGE.margin * 2;

const BRAND_COLOR = '#1d4ed8';
const SLATE_900 = '#0f172a';
const SLATE_600 = '#475569';
const SLATE_500 = '#64748b';
const BORDER = '#e2e8f0';
const ROW_ALT = '#f8fafc';

const STATUS_LABELS: Record<VehicleStatus, string> = {
  DRAFT: 'Borrador',
  AVAILABLE: 'Disponible',
  RESERVED: 'Reservado',
  SOLD: 'Vendido',
  ARCHIVED: 'Archivado',
};

const EVENT_LABELS: Record<LoginEvent, string> = {
  LOGIN_SUCCESS: 'Ingreso exitoso',
  LOGIN_FAILED: 'Ingreso fallido',
  LOGOUT: 'Salida',
  PASSWORD_RESET_REQUEST: 'Recuperación solicitada',
  PASSWORD_RESET_SUCCESS: 'Contraseña restablecida',
  CAPTCHA_FAILED: 'CAPTCHA fallido',
  ACCOUNT_LOCKED: 'Cuenta bloqueada',
  ACCOUNT_UNLOCKED: 'Cuenta desbloqueada',
};

type VehicleRow = Prisma.VehicleGetPayload<{
  include: { model: { include: { brand: true } } };
}>;

type AuditRow = Prisma.LoginAttemptGetPayload<{
  include: { user: { select: { email: true; firstName: true; lastName: true } } };
}>;

interface Column {
  label: string;
  width: number;
  align?: 'left' | 'right' | 'center';
}

interface TableCell {
  value: string;
  bold?: boolean;
}

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async vehicleReport(
    query: ReportVehicleQueryDto,
  ): Promise<{ buffer: Buffer; filename: string }> {
    const where: Prisma.VehicleWhereInput = {};
    if (!query.includeDeleted) {
      where.deletedAt = null;
    }
    if (query.status) {
      where.status = query.status;
    }
    if (query.brandId) {
      where.model = { brandId: query.brandId };
    }

    const vehicles = await this.prisma.vehicle.findMany({
      where,
      include: { model: { include: { brand: true } } },
      orderBy: [{ deletedAt: 'asc' }, { createdAt: 'desc' }],
    });

    const totalValue = vehicles.reduce((sum, vehicle) => sum + Number(vehicle.price), 0);
    const brandName =
      query.brandId && vehicles.length > 0 ? vehicles[0].model.brand.name : null;

    const filters = [
      `Marca: ${brandName ?? 'Todas'}`,
      `Estado: ${query.status ? STATUS_LABELS[query.status] : 'Todos'}`,
      `Incluye eliminados: ${query.includeDeleted ? 'Sí' : 'No'}`,
    ];

    const buffer = await this.render((doc) => {
      this.drawHeader(doc, 'Reporte de inventario de vehículos');
      this.drawMeta(doc, filters);
      this.drawSummaryBoxes(doc, [
        { label: 'Vehículos en el reporte', value: formatNumber(vehicles.length) },
        { label: 'Valor total del inventario', value: `Bs ${formatNumber(totalValue)}` },
        {
          label: 'Eliminados lógicamente',
          value: formatNumber(vehicles.filter((vehicle) => vehicle.deletedAt).length),
        },
      ]);

      const columns: Column[] = [
        { label: 'Marca / Modelo', width: 170 },
        { label: 'Año', width: 40, align: 'center' },
        { label: 'Estado', width: 72 },
        { label: 'Precio', width: 85, align: 'right' },
        { label: 'Km', width: 60, align: 'right' },
        { label: 'Situación', width: 88 },
      ];

      this.drawTable<VehicleRow>(doc, {
        columns,
        rows: vehicles,
        emptyMessage: 'No hay vehículos que coincidan con los filtros.',
        cells: (vehicle) => [
          { value: `${vehicle.model.brand.name} ${vehicle.model.name}` },
          { value: String(vehicle.year) },
          { value: STATUS_LABELS[vehicle.status] },
          { value: `Bs ${formatNumber(Number(vehicle.price))}` },
          { value: formatNumber(vehicle.mileageKm) },
          { value: vehicle.deletedAt ? 'Eliminado' : 'Activo' },
        ],
      });

      this.drawFooters(doc);
    });

    return { buffer, filename: `inventario-vehiculos-${dateStamp()}.pdf` };
  }

  async auditReport(query: ReportAuditQueryDto): Promise<{ buffer: Buffer; filename: string }> {
    const where: Prisma.LoginAttemptWhereInput = {};
    if (query.event) {
      where.event = query.event;
    }
    if (query.from || query.to) {
      where.createdAt = {};
      if (query.from) where.createdAt.gte = new Date(query.from);
      if (query.to) where.createdAt.lte = new Date(query.to);
    }

    const limit = query.limit ?? 200;
    const items = await this.prisma.loginAttempt.findMany({
      where,
      include: { user: { select: { email: true, firstName: true, lastName: true } } },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    const filters = [
      `Evento: ${query.event ? EVENT_LABELS[query.event] : 'Todos'}`,
      `Desde: ${query.from ? formatDateTime(new Date(query.from)) : 'Sin límite'}`,
      `Hasta: ${query.to ? formatDateTime(new Date(query.to)) : 'Sin límite'}`,
    ];

    const buffer = await this.render((doc) => {
      this.drawHeader(doc, 'Registro de accesos y auditoría');
      this.drawMeta(doc, filters);
      this.drawSummaryBoxes(doc, [
        { label: 'Registros incluidos', value: formatNumber(items.length) },
        {
          label: 'Ingresos correctos',
          value: formatNumber(items.filter((item) => item.event === LoginEvent.LOGIN_SUCCESS).length),
        },
        {
          label: 'Fallos / bloqueos',
          value: formatNumber(
            items.filter(
              (item) =>
                item.event === LoginEvent.LOGIN_FAILED ||
                item.event === LoginEvent.CAPTCHA_FAILED ||
                item.event === LoginEvent.ACCOUNT_LOCKED,
            ).length,
          ),
        },
      ]);

      const columns: Column[] = [
        { label: 'Usuario / Correo', width: 150 },
        { label: 'Evento', width: 110 },
        { label: 'IP', width: 90 },
        { label: 'Navegador / SO', width: 100 },
        { label: 'Fecha y hora', width: 65 },
      ];

      this.drawTable<AuditRow>(doc, {
        columns,
        rows: items,
        emptyMessage: 'No hay registros de acceso para los filtros indicados.',
        cells: (item) => [
          { value: auditUserName(item) },
          { value: EVENT_LABELS[item.event] ?? item.event },
          { value: item.ipAddress ?? '—' },
          { value: [item.browser, item.os].filter(Boolean).join(' · ') || '—' },
          { value: formatDateTime(item.createdAt) },
        ],
      });

      this.drawFooters(doc);
    });

    return { buffer, filename: `accesos-auditoria-${dateStamp()}.pdf` };
  }

  // ------------------------------------------------------------------ PDF helpers

  private render(build: (doc: PDFKit.PDFDocument) => void): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({
        size: 'A4',
        margin: PAGE.margin,
        bufferPages: true,
        info: { Title: 'AutoMarket', Author: 'AutoMarket' },
      });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      try {
        build(doc);
        doc.end();
      } catch (error) {
        reject(error);
      }
    });
  }

  private drawHeader(doc: PDFKit.PDFDocument, title: string): void {
    doc.rect(0, 0, PAGE.width, 82).fill(BRAND_COLOR);
    doc
      .fillColor('#ffffff')
      .font('Helvetica-Bold')
      .fontSize(20)
      .text('AutoMarket', PAGE.margin, 22);
    doc.font('Helvetica').fontSize(11).text(title, PAGE.margin, 50);
    doc
      .fontSize(9)
      .fillColor('#dbeafe')
      .text('Panel administrativo', PAGE.margin, 50, { width: CONTENT_WIDTH, align: 'right' });
    doc.fillColor(SLATE_900);
    doc.y = 106;
  }

  private drawMeta(doc: PDFKit.PDFDocument, filters: string[]): void {
    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor(SLATE_600)
      .text(`Generado el ${formatDateTime(new Date())}`, PAGE.margin, doc.y);
    doc.fillColor(SLATE_500).text(`Filtros · ${filters.join('   |   ')}`, PAGE.margin, doc.y + 3);
    doc.y += 16;
  }

  private drawSummaryBoxes(
    doc: PDFKit.PDFDocument,
    boxes: Array<{ label: string; value: string }>,
  ): void {
    const gap = 10;
    const width = (CONTENT_WIDTH - gap * (boxes.length - 1)) / boxes.length;
    const height = 58;
    const top = doc.y + 4;

    boxes.forEach((box, index) => {
      const x = PAGE.margin + index * (width + gap);
      doc.roundedRect(x, top, width, height, 6).fillAndStroke(ROW_ALT, BORDER);
      doc
        .font('Helvetica-Bold')
        .fontSize(15)
        .fillColor(SLATE_900)
        .text(box.value, x + 12, top + 12, { width: width - 24 });
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor(SLATE_500)
        .text(box.label, x + 12, top + 36, { width: width - 24 });
    });

    doc.y = top + height + 18;
    doc.fillColor(SLATE_900);
  }

  private drawTable<T>(doc: PDFKit.PDFDocument, options: {
    columns: Column[];
    rows: T[];
    cells: (row: T) => TableCell[];
    emptyMessage: string;
  }): void {
    const headerHeight = 22;
    const rowHeight = 20;

    const drawHeaderRow = () => {
      const top = doc.y;
      doc.rect(PAGE.margin, top, CONTENT_WIDTH, headerHeight).fill(SLATE_900);
      let x = PAGE.margin;
      options.columns.forEach((column) => {
        doc
          .font('Helvetica-Bold')
          .fontSize(8.5)
          .fillColor('#ffffff')
          .text(column.label, x + 6, top + 7, {
            width: column.width - 12,
            align: column.align ?? 'left',
            lineBreak: false,
            ellipsis: true,
          });
        x += column.width;
      });
      doc.y = top + headerHeight;
      doc.fillColor(SLATE_900);
    };

    drawHeaderRow();

    if (options.rows.length === 0) {
      doc
        .font('Helvetica-Oblique')
        .fontSize(9)
        .fillColor(SLATE_500)
        .text(options.emptyMessage, PAGE.margin, doc.y + 12, { width: CONTENT_WIDTH, align: 'center' });
      doc.y += 30;
      return;
    }

    options.rows.forEach((row, rowIndex) => {
      if (doc.y + rowHeight > PAGE.height - 60) {
        doc.addPage();
        doc.y = 70;
        drawHeaderRow();
      }

      const top = doc.y;
      if (rowIndex % 2 === 1) {
        doc.rect(PAGE.margin, top, CONTENT_WIDTH, rowHeight).fill(ROW_ALT);
      }
      doc
        .moveTo(PAGE.margin, top + rowHeight)
        .lineTo(PAGE.margin + CONTENT_WIDTH, top + rowHeight)
        .strokeColor(BORDER)
        .lineWidth(0.5)
        .stroke();

      const cells = options.cells(row);
      let x = PAGE.margin;
      cells.forEach((cell, index) => {
        const column = options.columns[index];
        if (!column) {
          return;
        }
        doc
          .font(cell.bold ? 'Helvetica-Bold' : 'Helvetica')
          .fontSize(8.5)
          .fillColor(SLATE_900)
          .text(cell.value, x + 6, top + 6, {
            width: column.width - 12,
            align: column.align ?? 'left',
            lineBreak: false,
            ellipsis: true,
          });
        x += column.width;
      });

      doc.y = top + rowHeight;
    });

    doc.y += 10;
  }

  private drawFooters(doc: PDFKit.PDFDocument): void {
    const range = doc.bufferedPageRange();
    const generated = formatDateTime(new Date());

    for (let index = range.start; index < range.start + range.count; index += 1) {
      doc.switchToPage(index);
      const y = PAGE.height - 36;
      doc
        .moveTo(PAGE.margin, y - 8)
        .lineTo(PAGE.width - PAGE.margin, y - 8)
        .strokeColor(BORDER)
        .lineWidth(0.5)
        .stroke();
      doc
        .font('Helvetica')
        .fontSize(7.5)
        .fillColor(SLATE_500)
        .text(`AutoMarket · Documento generado el ${generated}`, PAGE.margin, y, {
          width: CONTENT_WIDTH / 2,
          align: 'left',
          lineBreak: false,
        })
        .text(`Página ${index + 1} de ${range.count}`, PAGE.margin, y, {
          width: CONTENT_WIDTH,
          align: 'right',
          lineBreak: false,
        });
    }
  }
}

function formatDateTime(value: Date): string {
  return new Intl.DateTimeFormat('es-BO', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(value);
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat('es-BO', { maximumFractionDigits: 0 }).format(value);
}

function dateStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

function auditUserName(item: AuditRow): string {
  if (item.user) {
    const fullName = `${item.user.firstName} ${item.user.lastName}`.trim();
    return fullName ? `${fullName} (${item.user.email})` : item.user.email;
  }
  return item.emailAttempted ?? '—';
}

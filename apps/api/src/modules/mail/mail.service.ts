import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export type MailDeliveryMode = 'brevo' | 'development';

export interface MailDeliveryResult {
  mode: MailDeliveryMode;
  sent: boolean;
  /** Código interno para auditoría; nunca contiene datos del token. */
  reason?: string;
}

interface PasswordResetEmailInput {
  to: string;
  firstName: string;
  resetUrl: string;
  expiresInMinutes: number;
}

/**
 * Envío de correo transaccional mediante la API de Brevo.
 *
 * Sin BREVO_API_KEY no se simula un envío: el servicio devuelve
 * `sent: false` con el motivo `BREVO_NOT_CONFIGURED` y el llamador registra
 * ese estado en auditoría. El token de recuperación nunca se escribe en logs.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private warnedMissingConfig = false;

  constructor(private readonly configService: ConfigService) {}

  async sendPasswordResetEmail(input: PasswordResetEmailInput): Promise<MailDeliveryResult> {
    const apiKey = this.configService.get<string>('BREVO_API_KEY')?.trim();
    const fromEmail = this.configService.get<string>('BREVO_FROM_EMAIL')?.trim();
    const fromName = this.configService.get<string>('BREVO_FROM_NAME')?.trim() || 'AutoMarket';

    if (!apiKey) {
      if (!this.warnedMissingConfig) {
        this.warnedMissingConfig = true;
        this.logger.warn(
          'Brevo no está configurado (BREVO_API_KEY vacía): los correos de recuperación no se envían',
        );
      }
      return { mode: 'development', sent: false, reason: 'BREVO_NOT_CONFIGURED' };
    }

    if (!fromEmail) {
      this.logger.warn('BREVO_FROM_EMAIL no está configurada: no se puede enviar correo');
      return { mode: 'brevo', sent: false, reason: 'BREVO_FROM_EMAIL_MISSING' };
    }

    const subject = 'Restablece tu contraseña de AutoMarket';
    const textContent = [
      `Hola ${input.firstName},`,
      '',
      'Recibimos una solicitud para restablecer la contraseña de tu cuenta en AutoMarket.',
      'Abre el siguiente enlace para crear una contraseña nueva:',
      input.resetUrl,
      '',
      `El enlace caduca en ${input.expiresInMinutes} minutos y solo puede usarse una vez.`,
      'Si no solicitaste este cambio, ignora este mensaje: tu contraseña actual seguirá funcionando.',
      '',
      'AutoMarket',
    ].join('\n');

    const htmlContent = `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;color:#0f172a">
        <h2 style="color:#0f172a">Restablece tu contraseña</h2>
        <p>Hola ${escapeHtml(input.firstName)},</p>
        <p>Recibimos una solicitud para restablecer la contraseña de tu cuenta en <strong>AutoMarket</strong>.</p>
        <p style="margin:28px 0">
          <a href="${escapeHtmlAttribute(input.resetUrl)}"
             style="background:#0d9488;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:bold;display:inline-block">
            Crear una contraseña nueva
          </a>
        </p>
        <p>El enlace caduca en <strong>${input.expiresInMinutes} minutos</strong> y solo puede usarse una vez.</p>
        <p style="color:#64748b;font-size:13px">Si no solicitaste este cambio, ignora este mensaje: tu contraseña actual seguirá funcionando.</p>
        <p style="color:#94a3b8;font-size:12px">AutoMarket</p>
      </div>
    `.trim();

    try {
      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': apiKey,
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify({
          sender: { name: fromName, email: fromEmail },
          to: [{ email: input.to, name: input.firstName }],
          subject,
          htmlContent,
          textContent,
        }),
        signal: AbortSignal.timeout(10_000),
      });

      if (!response.ok) {
        this.logger.warn(`Brevo respondió con estado ${response.status}: el correo no se envió`);
        return { mode: 'brevo', sent: false, reason: `BREVO_HTTP_${response.status}` };
      }

      return { mode: 'brevo', sent: true };
    } catch {
      this.logger.warn('No se pudo contactar con Brevo: el correo no se envió');
      return { mode: 'brevo', sent: false, reason: 'BREVO_UNREACHABLE' };
    }
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeHtmlAttribute(value: string): string {
  return escapeHtml(value);
}

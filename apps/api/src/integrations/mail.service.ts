import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RsvpStatus } from '@prisma/client';
import * as nodemailer from 'nodemailer';

export interface SendRsvpEmailParams {
  eventTitle: string;
  coupleNames: string;
  fullName: string;
  status: RsvpStatus;
  guestCount: number;
  phone: string | null;
  email: string | null;
  companionNames: string | null;
  dietaryNotes: string | null;
  messageToCouple: string | null;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(private readonly configService: ConfigService) {}

  async sendRsvpNotification(params: SendRsvpEmailParams): Promise<boolean> {
    const host = this.configService.get<string>('SMTP_HOST');
    const port = Number(this.configService.get<string>('SMTP_PORT') || 587);
    const user = this.configService.get<string>('SMTP_USER');
    const pass = this.configService.get<string>('SMTP_PASS');
    const to = this.configService.get<string>('NOTIFY_EMAIL_TO');
    const from =
      this.configService.get<string>('SMTP_FROM') ||
      `Invitaciones Boda <${user || 'no-reply@localhost'}>`;

    if (!host || !user || !pass || !to) {
      this.logger.debug(
        'SMTP no configurado (falta SMTP_HOST/USER/PASS/NOTIFY_EMAIL_TO); se omite notificación por email.',
      );
      return false;
    }

    const statusLabel =
      params.status === RsvpStatus.CONFIRMED ? 'Confirmó asistencia' : 'No podrá asistir';

    const subject = `[${params.eventTitle}] ${params.fullName} — ${statusLabel}`;

    const text = [
      `Nueva respuesta RSVP para ${params.eventTitle} (${params.coupleNames})`,
      '',
      `Invitado: ${params.fullName}`,
      `Estado: ${statusLabel}`,
      `Personas: ${params.guestCount}`,
      params.phone ? `Teléfono: ${params.phone}` : null,
      params.email ? `Email: ${params.email}` : null,
      params.companionNames ? `Acompañantes: ${params.companionNames}` : null,
      params.dietaryNotes ? `Notas alimentarias: ${params.dietaryNotes}` : null,
      params.messageToCouple ? `Mensaje: ${params.messageToCouple}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    const html = `
      <div style="font-family: sans-serif; color: #292524; max-width: 560px;">
        <h2 style="margin-bottom: 4px;">${this.escapeHtml(params.eventTitle)}</h2>
        <p style="color: #78716c; margin-top: 0;">Nueva respuesta RSVP</p>
        <table style="width: 100%; border-collapse: collapse; margin-top: 12px;">
          <tr><td style="padding: 6px 0; font-weight: bold;">Invitado:</td><td>${this.escapeHtml(params.fullName)}</td></tr>
          <tr><td style="padding: 6px 0; font-weight: bold;">Estado:</td><td>${this.escapeHtml(statusLabel)}</td></tr>
          <tr><td style="padding: 6px 0; font-weight: bold;">Personas:</td><td>${params.guestCount}</td></tr>
          ${params.phone ? `<tr><td style="padding: 6px 0; font-weight: bold;">Teléfono:</td><td>${this.escapeHtml(params.phone)}</td></tr>` : ''}
          ${params.email ? `<tr><td style="padding: 6px 0; font-weight: bold;">Email:</td><td>${this.escapeHtml(params.email)}</td></tr>` : ''}
          ${params.companionNames ? `<tr><td style="padding: 6px 0; font-weight: bold;">Acompañantes:</td><td>${this.escapeHtml(params.companionNames)}</td></tr>` : ''}
          ${params.dietaryNotes ? `<tr><td style="padding: 6px 0; font-weight: bold;">Restricciones:</td><td>${this.escapeHtml(params.dietaryNotes)}</td></tr>` : ''}
          ${params.messageToCouple ? `<tr><td style="padding: 6px 0; font-weight: bold;">Mensaje:</td><td>${this.escapeHtml(params.messageToCouple)}</td></tr>` : ''}
        </table>
      </div>
    `;

    try {
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });

      await transporter.sendMail({ from, to, subject, text, html });
      this.logger.log(`Email RSVP enviado para "${params.fullName}"`);
      return true;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Error desconocido SMTP';
      this.logger.error(`Error al enviar email RSVP: ${message}`);
      return false;
    }
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}

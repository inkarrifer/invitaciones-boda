import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RsvpStatus } from '@prisma/client';
import * as nodemailer from 'nodemailer';

export interface SendRsvpEmailParams {
  eventTitle: string;
  coupleNames: string;
  eventDate?: Date;
  venueName?: string;
  venueAddress?: string;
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

  private getSmtpConfig() {
    const host = this.configService.get<string>('SMTP_HOST');
    const port = Number(this.configService.get<string>('SMTP_PORT') || 587);
    const user = this.configService.get<string>('SMTP_USER');
    const pass = this.configService.get<string>('SMTP_PASS');
    const to = this.configService.get<string>('NOTIFY_EMAIL_TO');
    const from =
      this.configService.get<string>('SMTP_FROM') ||
      `Invitaciones Boda <${user || 'no-reply@localhost'}>`;

    return { host, port, user, pass, to, from };
  }

  async sendRsvpNotification(params: SendRsvpEmailParams): Promise<boolean> {
    const { host, port, user, pass, to, from } = this.getSmtpConfig();

    if (!host || !user || !pass || !to) {
      this.logger.debug(
        'SMTP no configurado (falta SMTP_HOST/USER/PASS/NOTIFY_EMAIL_TO); se omite notificación por email.',
      );
      return false;
    }

    const statusLabel =
      params.status === RsvpStatus.CONFIRMED
        ? 'Confirmó asistencia'
        : 'No podrá asistir';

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
        <p style="color: #78716c; margin-top: 0;">Nueva confirmación recibida</p>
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
      this.logger.log(`Email de aviso enviado a novios para "${params.fullName}"`);
      return true;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Error desconocido SMTP';
      this.logger.error(`Error al enviar email de aviso: ${message}`);
      return false;
    }
  }

  async sendGuestConfirmation(params: SendRsvpEmailParams): Promise<boolean> {
    if (!params.email) return false;

    const { host, port, user, pass, from } = this.getSmtpConfig();
    if (!host || !user || !pass) {
      return false;
    }

    const isConfirmed = params.status === RsvpStatus.CONFIRMED;
    const subject = isConfirmed
      ? `Confirmación recibida — ${params.eventTitle} (${params.coupleNames})`
      : `Gracias por tu respuesta — ${params.eventTitle}`;

    const formattedDate = params.eventDate
      ? new Intl.DateTimeFormat('es-PE', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }).format(params.eventDate)
      : '';

    const html = `
      <div style="font-family: Georgia, serif; color: #292524; max-width: 560px; padding: 24px; background: #FAF7F2; border-radius: 16px;">
        <p style="font-size: 12px; letter-spacing: 0.2em; text-transform: uppercase; color: #8C7250; margin: 0;">${this.escapeHtml(params.eventTitle)}</p>
        <h2 style="margin: 8px 0 12px; font-size: 26px;">${this.escapeHtml(params.coupleNames)}</h2>
        <p style="font-family: sans-serif; font-size: 14px; line-height: 1.6;">
          Hola <strong>${this.escapeHtml(params.fullName)}</strong>,
          ${
            isConfirmed
              ? `hemos registrado tu confirmación para <strong>${params.guestCount} ${params.guestCount === 1 ? 'persona' : 'personas'}</strong>.`
              : 'agradecemos que nos hayas avisado que no podrás acompañarnos en esta ocasión.'
          }
        </p>
        ${
          isConfirmed && (formattedDate || params.venueName)
            ? `<div style="font-family: sans-serif; font-size: 13px; background: #ffffff; padding: 14px 16px; border-radius: 12px; margin-top: 14px; border: 1px solid #E5DEC9;">
                ${formattedDate ? `<p style="margin: 0 0 6px;"><strong>Fecha:</strong> ${this.escapeHtml(formattedDate)}</p>` : ''}
                ${params.venueName ? `<p style="margin: 0;"><strong>Lugar:</strong> ${this.escapeHtml(params.venueName)}${params.venueAddress ? ` — ${this.escapeHtml(params.venueAddress)}` : ''}</p>` : ''}
              </div>`
            : ''
        }
        <p style="font-family: sans-serif; font-size: 12px; color: #78716c; margin-top: 18px;">
          Con cariño, ${this.escapeHtml(params.coupleNames)}.
        </p>
      </div>
    `;

    try {
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });

      await transporter.sendMail({
        from,
        to: params.email,
        subject,
        html,
      });
      this.logger.log(`Correo de comprobante enviado al invitado ${params.email}`);
      return true;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Error desconocido SMTP';
      this.logger.error(`Error al enviar comprobante al invitado: ${message}`);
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

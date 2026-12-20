import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { sheets } from '@googleapis/sheets';
import { RsvpStatus } from '@prisma/client';
import { JWT } from 'google-auth-library';

export interface AppendRsvpRowParams {
  googleSheetId: string | null;
  createdAt: Date;
  fullName: string;
  status: RsvpStatus;
  guestCount: number;
  phone: string | null;
  email: string | null;
  companionNames: string | null;
  dietaryNotes: string | null;
  messageToCouple: string | null;
}

export interface AppendGiftRowParams {
  googleSheetId: string | null;
  createdAt: Date;
  eventTitle: string;
  giftTitle: string;
  guestName: string;
  amount: number;
  currency: string;
  methodLabel: string;
  statusLabel: string;
  operationCode: string | null;
  guestPhone: string | null;
  guestEmail: string | null;
  message: string | null;
}

@Injectable()
export class GoogleSheetsService {
  private readonly logger = new Logger(GoogleSheetsService.name);

  constructor(private readonly configService: ConfigService) {}

  async appendRsvpRow(
    params: AppendRsvpRowParams,
  ): Promise<{ synced: boolean; error?: string }> {
    const clientEmail = this.configService.get<string>(
      'GOOGLE_SERVICE_ACCOUNT_EMAIL',
    );
    const rawPrivateKey = this.configService.get<string>('GOOGLE_PRIVATE_KEY');
    const range =
      this.configService.get<string>('GOOGLE_SHEET_RANGE') || 'A:I';

    if (!params.googleSheetId || !clientEmail || !rawPrivateKey) {
      this.logger.debug(
        'Google Sheets no configurado (falta googleSheetId o credenciales); se omite sincronización.',
      );
      return { synced: false };
    }

    try {
      const auth = new JWT({
        email: clientEmail,
        key: rawPrivateKey.replace(/\\n/g, '\n'),
        scopes: ['https://www.googleapis.com/auth/spreadsheets'],
      });

      const sheetsApi = sheets({ version: 'v4', auth });
      const statusLabel =
        params.status === RsvpStatus.CONFIRMED ? 'Confirmado' : 'No asistirá';

      await sheetsApi.spreadsheets.values.append({
        spreadsheetId: params.googleSheetId,
        range,
        valueInputOption: 'USER_ENTERED',
        requestBody: {
          values: [
            [
              params.createdAt.toISOString(),
              params.fullName,
              statusLabel,
              params.guestCount,
              params.phone ?? '',
              params.email ?? '',
              params.companionNames ?? '',
              params.dietaryNotes ?? '',
              params.messageToCouple ?? '',
            ],
          ],
        },
      });

      this.logger.log(`Fila añadida en Google Sheets para "${params.fullName}"`);
      return { synced: true };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Error desconocido en Sheets';
      this.logger.error(
        `Error al sincronizar RSVP con Google Sheets: ${message}`,
      );
      return { synced: false, error: message };
    }
  }

  async appendGiftRow(
    params: AppendGiftRowParams,
  ): Promise<{ synced: boolean; error?: string }> {
    const clientEmail = this.configService.get<string>(
      'GOOGLE_SERVICE_ACCOUNT_EMAIL',
    );
    const rawPrivateKey = this.configService.get<string>('GOOGLE_PRIVATE_KEY');
    const range =
      this.configService.get<string>('GOOGLE_GIFTS_SHEET_RANGE') ||
      'Regalos!A:L';

    if (!params.googleSheetId || !clientEmail || !rawPrivateKey) {
      this.logger.debug(
        'Google Sheets no configurado; se omite sincronización de regalo.',
      );
      return { synced: false };
    }

    try {
      const auth = new JWT({
        email: clientEmail,
        key: rawPrivateKey.replace(/\\n/g, '\n'),
        scopes: ['https://www.googleapis.com/auth/spreadsheets'],
      });

      const sheetsApi = sheets({ version: 'v4', auth });
      await sheetsApi.spreadsheets.values.append({
        spreadsheetId: params.googleSheetId,
        range,
        valueInputOption: 'USER_ENTERED',
        requestBody: {
          values: [
            [
              params.createdAt.toISOString(),
              params.eventTitle,
              params.giftTitle,
              params.guestName,
              params.amount,
              params.currency,
              params.methodLabel,
              params.statusLabel,
              params.operationCode ?? '',
              params.guestPhone ?? '',
              params.guestEmail ?? '',
              params.message ?? '',
            ],
          ],
        },
      });

      this.logger.log(
        `Fila de regalo añadida en Google Sheets para "${params.guestName}"`,
      );
      return { synced: true };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Error desconocido en Sheets';
      this.logger.error(
        `Error al sincronizar regalo con Google Sheets: ${message}`,
      );
      return { synced: false, error: message };
    }
  }
}

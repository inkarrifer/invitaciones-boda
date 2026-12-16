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
}

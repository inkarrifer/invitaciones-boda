import { Module } from '@nestjs/common';
import { GoogleSheetsService } from './google-sheets.service';
import { MailService } from './mail.service';

@Module({
  providers: [GoogleSheetsService, MailService],
  exports: [GoogleSheetsService, MailService],
})
export class IntegrationsModule {}

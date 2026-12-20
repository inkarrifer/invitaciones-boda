import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from '@nestjs/common';
import { GiftsService } from './gifts.service';

@Controller('api/webhooks')
export class WebhooksController {
  constructor(private readonly giftsService: GiftsService) {}

  @Post('mercadopago')
  @HttpCode(HttpStatus.OK)
  handleMercadoPago(
    @Body()
    body: {
      type?: string;
      action?: string;
      data?: { id?: string | number };
      id?: string | number;
    },
    @Query('type') queryType?: string,
    @Query('topic') queryTopic?: string,
    @Query('data.id') queryDataId?: string,
    @Query('id') queryId?: string,
    @Headers('x-signature') signatureHeader?: string,
    @Headers('x-request-id') requestIdHeader?: string,
  ) {
    const type = queryType || queryTopic || body?.type || body?.action || '';
    const rawDataId = queryDataId ?? queryId ?? body?.data?.id ?? body?.id;
    const dataId = rawDataId !== undefined ? String(rawDataId) : undefined;

    return this.giftsService.handleMercadoPagoWebhook({
      type,
      dataId,
      signatureHeader,
      requestIdHeader,
    });
  }
}

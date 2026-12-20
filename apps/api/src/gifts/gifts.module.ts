import { Module } from '@nestjs/common';
import { IntegrationsModule } from '../integrations/integrations.module';
import { StorageModule } from '../storage/storage.module';
import { AdminGiftsController } from './admin-gifts.controller';
import { GiftsController } from './gifts.controller';
import { GiftsService } from './gifts.service';
import { MercadoPagoProProvider } from './payments/mercadopago-pro.provider';
import { PaymentGatewayService } from './payments/payment-gateway.service';
import { WebhooksController } from './webhooks.controller';

@Module({
  imports: [IntegrationsModule, StorageModule],
  controllers: [GiftsController, AdminGiftsController, WebhooksController],
  providers: [GiftsService, MercadoPagoProProvider, PaymentGatewayService],
  exports: [GiftsService, PaymentGatewayService],
})
export class GiftsModule {}

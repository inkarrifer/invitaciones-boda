import {
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PaymentProvider } from '@prisma/client';
import { MercadoPagoProProvider } from './mercadopago-pro.provider';
import type {
  CheckoutSessionResult,
  CreateCheckoutInput,
  GatewayConfigStatus,
  NormalizedGatewayPayment,
  PaymentGatewayProvider,
} from './payment-gateway.types';

@Injectable()
export class PaymentGatewayService {
  private readonly providers: Map<PaymentProvider, PaymentGatewayProvider>;

  constructor(private readonly mercadoPagoPro: MercadoPagoProProvider) {
    // Registro extensible: aquí se podrá sumar MERCADOPAGO_BRICKS sin tocar GiftsService.
    this.providers = new Map<PaymentProvider, PaymentGatewayProvider>([
      [PaymentProvider.MERCADOPAGO_PRO, this.mercadoPagoPro],
    ]);
  }

  private getProvider(provider: PaymentProvider): PaymentGatewayProvider {
    const impl = this.providers.get(provider);
    if (!impl) {
      throw new ServiceUnavailableException(
        `El proveedor de pago "${provider}" aún no está disponible.`,
      );
    }
    return impl;
  }

  getConfigStatus(
    provider: PaymentProvider = PaymentProvider.MERCADOPAGO_PRO,
  ): GatewayConfigStatus {
    return this.getProvider(provider).getConfigStatus();
  }

  isConfigured(
    provider: PaymentProvider = PaymentProvider.MERCADOPAGO_PRO,
  ): boolean {
    const impl = this.providers.get(provider);
    return impl ? impl.isConfigured() : false;
  }

  isAnyCardGatewayConfigured(): boolean {
    return Array.from(this.providers.values()).some((p) => p.isConfigured());
  }

  createCheckout(
    provider: PaymentProvider,
    input: CreateCheckoutInput,
  ): Promise<CheckoutSessionResult> {
    return this.getProvider(provider).createCheckout(input);
  }

  verifyWebhookSignature(
    provider: PaymentProvider,
    params: {
      signatureHeader?: string;
      requestIdHeader?: string;
      dataId?: string;
    },
  ): boolean {
    return this.getProvider(provider).verifyWebhookSignature(params);
  }

  fetchPayment(
    provider: PaymentProvider,
    paymentId: string,
  ): Promise<NormalizedGatewayPayment> {
    return this.getProvider(provider).fetchPayment(paymentId);
  }
}

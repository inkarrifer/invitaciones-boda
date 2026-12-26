import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ContributionStatus, PaymentProvider } from '@prisma/client';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import type {
  CheckoutSessionResult,
  CreateCheckoutInput,
  GatewayConfigStatus,
  NormalizedGatewayPayment,
  PaymentGatewayProvider,
} from './payment-gateway.types';

const MP_API_BASE = 'https://api.mercadopago.com';

interface MpPreferenceResponse {
  id: string;
  init_point?: string;
  sandbox_init_point?: string;
}

interface MpPaymentResponse {
  id: number | string;
  status: string;
  status_detail?: string;
  external_reference?: string | null;
  transaction_amount: number;
  currency_id: string;
  date_approved?: string | null;
  payment_method_id?: string | null;
  payment_type_id?: string | null;
}

export function mapMercadoPagoStatus(status: string): ContributionStatus {
  switch (status.toLowerCase()) {
    case 'approved':
      return ContributionStatus.APPROVED;
    case 'pending':
    case 'in_process':
    case 'authorized':
      return ContributionStatus.PENDING_VERIFICATION;
    case 'cancelled':
      return ContributionStatus.CANCELLED;
    case 'rejected':
    case 'refunded':
    case 'charged_back':
    default:
      return ContributionStatus.REJECTED;
  }
}

@Injectable()
export class MercadoPagoProProvider implements PaymentGatewayProvider {
  readonly provider = PaymentProvider.MERCADOPAGO_PRO;
  private readonly logger = new Logger(MercadoPagoProProvider.name);

  constructor(private readonly configService: ConfigService) {}

  private get accessToken(): string {
    return (this.configService.get<string>('MP_ACCESS_TOKEN') || '').trim();
  }

  private get publicKey(): string {
    return (this.configService.get<string>('MP_PUBLIC_KEY') || '').trim();
  }

  private get webhookSecret(): string {
    return (this.configService.get<string>('MP_WEBHOOK_SECRET') || '').trim();
  }

  private get isSandbox(): boolean {
    return (
      (this.configService.get<string>('MP_SANDBOX') || '').toLowerCase() ===
      'true'
    );
  }

  private get publicWebUrl(): string {
    return (this.configService.get<string>('PUBLIC_WEB_URL') || '')
      .trim()
      .replace(/\/$/, '');
  }

  private get publicApiUrl(): string {
    const raw = (this.configService.get<string>('PUBLIC_API_URL') || '')
      .trim()
      .replace(/\/$/, '');
    return raw || this.publicWebUrl;
  }

  getConfigStatus(): GatewayConfigStatus {
    const accessTokenConfigured = Boolean(this.accessToken);
    const publicKeyConfigured = Boolean(this.publicKey);
    const webhookSecretConfigured = Boolean(this.webhookSecret);
    const publicWebUrlConfigured = Boolean(this.publicWebUrl);

    const missingEnvVars: string[] = [];
    if (!accessTokenConfigured) missingEnvVars.push('MP_ACCESS_TOKEN');
    if (!webhookSecretConfigured) missingEnvVars.push('MP_WEBHOOK_SECRET');
    if (!publicWebUrlConfigured) missingEnvVars.push('PUBLIC_WEB_URL');

    return {
      provider: this.provider,
      configured: accessTokenConfigured,
      sandbox: this.isSandbox,
      accessTokenConfigured,
      publicKeyConfigured,
      webhookSecretConfigured,
      publicWebUrlConfigured,
      missingEnvVars,
      webhookPath: '/api/webhooks/mercadopago',
    };
  }

  isConfigured(): boolean {
    return Boolean(this.accessToken);
  }

  async createCheckout(
    input: CreateCheckoutInput,
  ): Promise<CheckoutSessionResult> {
    if (!this.accessToken) {
      throw new ServiceUnavailableException(
        'La pasarela de pagos con tarjeta aún no está configurada.',
      );
    }

    const baseWeb = this.publicWebUrl || 'http://localhost:5173';
    const eventPath =
      input.eventSlug === 'boda-civil'
        ? '/'
        : `/e/${encodeURIComponent(input.eventSlug)}`;
    const returnBase = `${baseWeb}${eventPath}`;
    const isHttps = baseWeb.startsWith('https://');

    const backUrls = {
      success: `${returnBase}?giftPayment=success&contributionId=${encodeURIComponent(input.contributionId)}`,
      pending: `${returnBase}?giftPayment=pending&contributionId=${encodeURIComponent(input.contributionId)}`,
      failure: `${returnBase}?giftPayment=failure&contributionId=${encodeURIComponent(input.contributionId)}`,
    };

    const descriptor = `Boda ${input.coupleNames}`
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9 ]/g, '')
      .slice(0, 22)
      .trim();

    const body: Record<string, unknown> = {
      items: [
        {
          id: input.giftItemId,
          title: input.giftTitle.slice(0, 120),
          description: (input.giftDescription || `Regalo de ${input.guestName}`).slice(
            0,
            250,
          ),
          quantity: 1,
          currency_id: input.currency,
          unit_price: Number(input.amount.toFixed(2)),
        },
      ],
      payer: {
        name: input.guestName.slice(0, 100),
        ...(input.guestEmail ? { email: input.guestEmail } : {}),
      },
      external_reference: input.contributionId,
      back_urls: backUrls,
      ...(isHttps ? { auto_return: 'approved' } : {}),
      ...(this.publicApiUrl.startsWith('https://')
        ? { notification_url: `${this.publicApiUrl}/api/webhooks/mercadopago` }
        : {}),
      ...(descriptor ? { statement_descriptor: descriptor } : {}),
      metadata: {
        contribution_id: input.contributionId,
        gift_item_id: input.giftItemId,
        event_slug: input.eventSlug,
      },
    };

    const response = await fetch(`${MP_API_BASE}/checkout/preferences`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json',
        'X-Idempotency-Key': randomUUID(),
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      this.logger.error(
        `Error creando preferencia Mercado Pago (${response.status}): ${text}`,
      );
      throw new BadGatewayException(
        'No se pudo iniciar el pago con tarjeta en Mercado Pago. Intenta nuevamente o usa Yape/Plin/Transferencia.',
      );
    }

    const data = (await response.json()) as MpPreferenceResponse;
    // Mercado Pago recomienda usar siempre `init_point` incluso con credenciales de prueba;
    // `sandbox_init_point` es legacy y suele devolver "Oh, no, algo anduvo mal.".
    const checkoutUrl = data.init_point || data.sandbox_init_point;

    if (!checkoutUrl) {
      throw new BadGatewayException(
        'Mercado Pago no devolvió una URL de pago válida.',
      );
    }

    return {
      provider: this.provider,
      preferenceId: data.id,
      checkoutUrl,
      sandbox: this.isSandbox,
    };
  }

  verifyWebhookSignature(params: {
    signatureHeader?: string;
    requestIdHeader?: string;
    dataId?: string;
  }): boolean {
    const secret = this.webhookSecret;
    if (!secret) {
      const isProd =
        (this.configService.get<string>('NODE_ENV') || '').toLowerCase() ===
        'production';
      if (isProd) {
        this.logger.error(
          'MP_WEBHOOK_SECRET no configurado en producción; rechazando webhook.',
        );
        return false;
      }
      this.logger.warn(
        'MP_WEBHOOK_SECRET no configurado en desarrollo; omitiendo verificación de firma.',
      );
      return true;
    }

    if (!params.signatureHeader) {
      return false;
    }

    const parts = Object.fromEntries(
      params.signatureHeader.split(',').map((entry) => {
        const [k, v] = entry.split('=').map((s) => s.trim());
        return [k, v];
      }),
    );

    const ts = parts.ts;
    const v1 = parts.v1;
    if (!ts || !v1 || !/^[a-fA-F0-9]+$/.test(v1)) {
      return false;
    }

    const manifestPieces: string[] = [];
    if (params.dataId) {
      manifestPieces.push(`id:${params.dataId.toLowerCase()}`);
    }
    if (params.requestIdHeader) {
      manifestPieces.push(`request-id:${params.requestIdHeader}`);
    }
    manifestPieces.push(`ts:${ts}`);
    const manifest = `${manifestPieces.join(';')};`;

    const expectedHex = createHmac('sha256', secret)
      .update(manifest)
      .digest('hex');

    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const receivedBuf = Buffer.from(v1.toLowerCase(), 'hex');
    if (expectedBuf.length !== receivedBuf.length) {
      return false;
    }

    return timingSafeEqual(expectedBuf, receivedBuf);
  }

  async fetchPayment(paymentId: string): Promise<NormalizedGatewayPayment> {
    if (!this.accessToken) {
      throw new ServiceUnavailableException(
        'MP_ACCESS_TOKEN no configurado en el servidor.',
      );
    }

    const response = await fetch(
      `${MP_API_BASE}/v1/payments/${encodeURIComponent(paymentId)}`,
      {
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
        },
      },
    );

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      this.logger.error(
        `Error consultando pago MP ${paymentId} (${response.status}): ${text}`,
      );
      throw new BadGatewayException(
        'No se pudo consultar el estado del pago en Mercado Pago.',
      );
    }

    const data = (await response.json()) as MpPaymentResponse;
    return {
      paymentId: String(data.id),
      externalReference: data.external_reference ?? null,
      rawStatus: data.status,
      mappedStatus: mapMercadoPagoStatus(data.status),
      amount: Number(data.transaction_amount),
      currency: data.currency_id,
      paidAt: data.date_approved ? new Date(data.date_approved) : null,
      metadata: {
        statusDetail: data.status_detail ?? null,
        paymentMethodId: data.payment_method_id ?? null,
        paymentTypeId: data.payment_type_id ?? null,
      },
    };
  }
}

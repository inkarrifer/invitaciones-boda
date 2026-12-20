import {
  ContributionStatus,
  CurrencyCode,
  PaymentProvider,
} from '@prisma/client';

export interface CreateCheckoutInput {
  contributionId: string;
  giftItemId: string;
  giftTitle: string;
  giftDescription?: string | null;
  eventSlug: string;
  coupleNames: string;
  guestName: string;
  guestEmail?: string | null;
  amount: number;
  currency: CurrencyCode;
}

export interface CheckoutSessionResult {
  provider: PaymentProvider;
  preferenceId: string;
  checkoutUrl: string;
  sandbox: boolean;
}

export interface NormalizedGatewayPayment {
  paymentId: string;
  externalReference: string | null;
  rawStatus: string;
  mappedStatus: ContributionStatus;
  amount: number;
  currency: string;
  paidAt: Date | null;
  metadata: Record<string, unknown>;
}

export interface GatewayConfigStatus {
  provider: PaymentProvider;
  configured: boolean;
  sandbox: boolean;
  accessTokenConfigured: boolean;
  publicKeyConfigured: boolean;
  webhookSecretConfigured: boolean;
  publicWebUrlConfigured: boolean;
  missingEnvVars: string[];
  webhookPath: string;
}

export interface PaymentGatewayProvider {
  readonly provider: PaymentProvider;
  getConfigStatus(): GatewayConfigStatus;
  isConfigured(): boolean;
  createCheckout(input: CreateCheckoutInput): Promise<CheckoutSessionResult>;
  verifyWebhookSignature(params: {
    signatureHeader?: string;
    requestIdHeader?: string;
    dataId?: string;
  }): boolean;
  fetchPayment(paymentId: string): Promise<NormalizedGatewayPayment>;
}

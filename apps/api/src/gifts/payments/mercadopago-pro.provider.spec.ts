import { createHmac } from 'node:crypto';
import {
  ContributionStatus,
} from '@prisma/client';
import {
  mapMercadoPagoStatus,
  MercadoPagoProProvider,
} from './mercadopago-pro.provider';

describe('MercadoPagoProProvider', () => {
  function makeProvider(env: Record<string, string>) {
    const config = {
      get: (key: string) => env[key],
    };
    return new MercadoPagoProProvider(config as never);
  }

  it('verifies valid HMAC webhook signatures and rejects tampered ones', () => {
    const secret = 'test-webhook-secret';
    const provider = makeProvider({
      NODE_ENV: 'production',
      MP_WEBHOOK_SECRET: secret,
    });

    const dataId = '123456789';
    const requestId = 'req-abc';
    const ts = '1700000000';
    const manifest = `id:${dataId};request-id:${requestId};ts:${ts};`;
    const v1 = createHmac('sha256', secret).update(manifest).digest('hex');

    expect(
      provider.verifyWebhookSignature({
        signatureHeader: `ts=${ts},v1=${v1}`,
        requestIdHeader: requestId,
        dataId,
      }),
    ).toBe(true);

    expect(
      provider.verifyWebhookSignature({
        signatureHeader: `ts=${ts},v1=${'0'.repeat(64)}`,
        requestIdHeader: requestId,
        dataId,
      }),
    ).toBe(false);
  });

  it('rejects webhooks in production when MP_WEBHOOK_SECRET is missing', () => {
    const provider = makeProvider({
      NODE_ENV: 'production',
    });
    expect(provider.verifyWebhookSignature({ dataId: '123' })).toBe(false);
  });

  it('maps Mercado Pago statuses accurately', () => {
    expect(mapMercadoPagoStatus('approved')).toBe(ContributionStatus.APPROVED);
    expect(mapMercadoPagoStatus('in_process')).toBe(
      ContributionStatus.PENDING_VERIFICATION,
    );
    expect(mapMercadoPagoStatus('pending')).toBe(
      ContributionStatus.PENDING_VERIFICATION,
    );
    expect(mapMercadoPagoStatus('cancelled')).toBe(
      ContributionStatus.CANCELLED,
    );
    expect(mapMercadoPagoStatus('rejected')).toBe(ContributionStatus.REJECTED);
  });
});

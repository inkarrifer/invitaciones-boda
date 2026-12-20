import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  ContributionStatus,
  CurrencyCode,
  EventType,
  GiftVisibility,
  PaymentMethodType,
  PaymentProvider,
  Prisma,
  UserRole,
} from '@prisma/client';
import { GiftsService } from './gifts.service';

describe('GiftsService', () => {
  const mockTx = {
    giftItem: { findFirst: jest.fn() },
    giftContribution: {
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
  };

  const mockPrisma = {
    event: { findFirst: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
    giftRegistry: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    giftItem: { findMany: jest.fn() },
    giftPaymentMethod: { findFirst: jest.fn(), count: jest.fn() },
    giftContribution: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn(
      (fn: (tx: typeof mockTx) => Promise<unknown>) => fn(mockTx),
    ),
  };

  const mockStorage = {
    uploadImage: jest.fn(),
    deleteImage: jest.fn(),
    uploadPrivateFile: jest.fn(),
    readPrivateFile: jest.fn(),
    deletePrivateFile: jest.fn(),
  };

  const mockGateway = {
    isAnyCardGatewayConfigured: jest.fn().mockReturnValue(false),
    isConfigured: jest.fn().mockReturnValue(false),
    getConfigStatus: jest.fn().mockReturnValue({
      provider: PaymentProvider.MERCADOPAGO_PRO,
      configured: false,
      sandbox: false,
      accessTokenConfigured: false,
      publicKeyConfigured: false,
      webhookSecretConfigured: false,
      publicWebUrlConfigured: false,
      missingEnvVars: ['MP_ACCESS_TOKEN'],
      webhookPath: '/api/webhooks/mercadopago',
    }),
    createCheckout: jest.fn(),
    verifyWebhookSignature: jest.fn(),
    fetchPayment: jest.fn(),
  };

  const mockMail = {
    sendGiftContributionNotification: jest.fn().mockResolvedValue(false),
    sendGiftThankYou: jest.fn().mockResolvedValue(false),
  };

  const mockSheets = {
    appendGiftRow: jest.fn().mockResolvedValue({ synced: false }),
  };

  let service: GiftsService;

  beforeEach(() => {
    jest.clearAllMocks();
    mockGateway.isAnyCardGatewayConfigured.mockReturnValue(false);
    mockGateway.isConfigured.mockReturnValue(false);
    service = new GiftsService(
      mockPrisma as never,
      mockStorage as never,
      mockGateway as never,
      mockMail as never,
      mockSheets as never,
    );
  });

  it('calculates public raisedAmount strictly from APPROVED contributions', async () => {
    mockPrisma.event.findFirst.mockResolvedValue({
      id: 'ev1',
      slug: 'boda-civil',
      type: EventType.CIVIL,
      giftRegistryId: 'reg1',
      giftRegistry: {
        id: 'reg1',
        name: 'Nuestra Mesa',
        defaultCurrency: CurrencyCode.PEN,
        acceptingContributions: true,
        closesAt: null,
        isActive: true,
      },
    });
    mockPrisma.giftPaymentMethod.count.mockResolvedValue(1);
    mockPrisma.giftItem.findMany.mockResolvedValue([
      {
        id: 'g1',
        title: 'Licuadora',
        description: null,
        category: 'Hogar',
        price: new Prisma.Decimal('300.00'),
        currency: CurrencyCode.PEN,
        imageUrl: null,
        visibleIn: GiftVisibility.ALL,
        allowPartial: false,
        minContribution: null,
        allowOverfund: false,
        isFreeAmount: false,
        sortOrder: 0,
        contributions: [
          {
            status: ContributionStatus.PENDING_VERIFICATION,
            amount: new Prisma.Decimal('300.00'),
            currency: CurrencyCode.PEN,
            expiresAt: new Date(Date.now() + 60 * 60 * 1000),
          },
        ],
      },
    ]);

    const res = await service.getPublicGiftsBySlug('boda-civil');
    expect(res.items[0].raisedAmount).toBe(0);
    expect(res.items[0].isGoalReached).toBe(false);
    expect(res.items[0].isReserved).toBe(true);
  });

  it('rejects duplicate contribution when unique gift is temporarily reserved', async () => {
    mockPrisma.event.findFirst.mockResolvedValue({
      id: 'ev1',
      slug: 'boda-civil',
      type: EventType.CIVIL,
      title: 'Boda Civil',
      coupleNames: 'Ana & Luis',
      whatsappNumber: '51999888777',
      giftRegistry: {
        id: 'reg1',
        isActive: true,
        acceptingContributions: true,
        closesAt: null,
        reservationTtlHours: 24,
      },
    });
    mockPrisma.giftPaymentMethod.findFirst.mockResolvedValue({
      id: 'pm1',
      type: PaymentMethodType.YAPE,
      label: 'Yape',
      currency: CurrencyCode.PEN,
    });
    mockTx.giftItem.findFirst.mockResolvedValue({
      id: 'g1',
      title: 'Juego de copas',
      price: new Prisma.Decimal('180.00'),
      currency: CurrencyCode.PEN,
      visibleIn: GiftVisibility.ALL,
      allowPartial: false,
      allowOverfund: false,
      isFreeAmount: false,
      minContribution: null,
      contributions: [
        {
          status: ContributionStatus.PENDING_VERIFICATION,
          amount: new Prisma.Decimal('180.00'),
          currency: CurrencyCode.PEN,
        },
      ],
    });

    await expect(
      service.createManualContribution('boda-civil', 'g1', {
        paymentMethodId: 'pm1',
        guestName: 'María',
        amount: '180.00',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('enforces minContribution for partial gifts and approves with audit metadata', async () => {
    mockPrisma.event.findFirst.mockResolvedValue({
      id: 'ev1',
      slug: 'boda-civil',
      type: EventType.CIVIL,
      title: 'Boda Civil',
      coupleNames: 'Ana & Luis',
      whatsappNumber: null,
      giftRegistry: {
        id: 'reg1',
        isActive: true,
        acceptingContributions: true,
        closesAt: null,
        reservationTtlHours: 24,
      },
    });
    mockPrisma.giftPaymentMethod.findFirst.mockResolvedValue({
      id: 'pm1',
      type: PaymentMethodType.YAPE,
      label: 'Yape',
      currency: CurrencyCode.PEN,
    });
    mockTx.giftItem.findFirst.mockResolvedValue({
      id: 'g2',
      title: 'Luna de miel',
      price: new Prisma.Decimal('1000.00'),
      currency: CurrencyCode.PEN,
      visibleIn: GiftVisibility.ALL,
      allowPartial: true,
      allowOverfund: false,
      isFreeAmount: false,
      minContribution: new Prisma.Decimal('50.00'),
      contributions: [],
    });

    await expect(
      service.createManualContribution('boda-civil', 'g2', {
        paymentMethodId: 'pm1',
        guestName: 'Pedro',
        amount: '20.00',
      }),
    ).rejects.toThrow(BadRequestException);

    mockPrisma.giftContribution.findUnique.mockResolvedValue({
      id: 'c1',
      methodType: PaymentMethodType.YAPE,
      gatewayPaymentId: null,
      paidAt: null,
      status: ContributionStatus.PENDING_VERIFICATION,
      createdAt: new Date(),
      guestName: 'Pedro',
      guestEmail: 'pedro@correo.com',
      guestPhone: null,
      amount: new Prisma.Decimal('100.00'),
      currency: CurrencyCode.PEN,
      operationCode: '12345',
      message: 'Felicidades',
      receiptStorageKey: null,
      sheetSynced: false,
      giftItem: { title: 'Luna de miel' },
      event: { title: 'Boda Civil', coupleNames: 'Ana & Luis', googleSheetId: null },
      paymentMethod: { label: 'Yape' },
    });
    mockPrisma.giftContribution.update.mockResolvedValue({
      id: 'c1',
      status: ContributionStatus.APPROVED,
      reviewedAt: new Date(),
      reviewNotes: 'Verificado en Yape',
      reviewedBy: { id: 'u1', name: 'Admin', email: 'a@b.com' },
    });

    await service.reviewContribution(
      'c1',
      { status: 'APPROVED', reviewNotes: 'Verificado en Yape' },
      { sub: 'u1', email: 'a@b.com', name: 'Admin', role: UserRole.ADMIN },
    );

    expect(mockPrisma.giftContribution.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: ContributionStatus.APPROVED,
          reviewedById: 'u1',
          expiresAt: null,
        }),
      }),
    );
  });

  it('rejects webhook with invalid signature and ignores duplicate approved payment', async () => {
    mockGateway.verifyWebhookSignature.mockReturnValue(false);
    await expect(
      service.handleMercadoPagoWebhook({
        type: 'payment',
        dataId: '999',
        signatureHeader: 'ts=1,v1=bad',
      }),
    ).rejects.toThrow(UnauthorizedException);

    mockGateway.verifyWebhookSignature.mockReturnValue(true);
    mockGateway.isConfigured.mockReturnValue(true);
    mockGateway.fetchPayment.mockResolvedValue({
      paymentId: 'mp-123',
      externalReference: 'c-1',
      rawStatus: 'approved',
      mappedStatus: ContributionStatus.APPROVED,
      amount: 200,
      currency: CurrencyCode.PEN,
      paidAt: new Date(),
      metadata: {},
    });
    mockTx.giftContribution.findFirst.mockResolvedValue({
      id: 'c-1',
      status: ContributionStatus.APPROVED,
      gatewayPaymentId: 'mp-123',
      amount: new Prisma.Decimal('200.00'),
      currency: CurrencyCode.PEN,
      gatewayMetadata: {},
      giftItem: { title: 'Luna de miel' },
      event: { title: 'Boda Civil', coupleNames: 'Ana & Luis', googleSheetId: null },
      paymentMethod: { label: 'Tarjeta' },
    });

    const res = await service.handleMercadoPagoWebhook({
      type: 'payment',
      dataId: 'mp-123',
    });
    expect(res).toEqual({ received: true, idempotent: true });
    expect(mockTx.giftContribution.update).not.toHaveBeenCalled();
  });

  it('downgrades approved webhook to PENDING_VERIFICATION on amount mismatch', async () => {
    mockGateway.verifyWebhookSignature.mockReturnValue(true);
    mockGateway.isConfigured.mockReturnValue(true);
    mockGateway.fetchPayment.mockResolvedValue({
      paymentId: 'mp-456',
      externalReference: 'c-2',
      rawStatus: 'approved',
      mappedStatus: ContributionStatus.APPROVED,
      amount: 50,
      currency: CurrencyCode.PEN,
      paidAt: new Date(),
      metadata: {},
    });
    mockTx.giftContribution.findFirst.mockResolvedValue({
      id: 'c-2',
      status: ContributionStatus.INITIATED,
      gatewayPaymentId: null,
      amount: new Prisma.Decimal('200.00'),
      currency: CurrencyCode.PEN,
      gatewayMetadata: {},
      paidAt: null,
      giftItem: { title: 'Luna de miel' },
      event: { title: 'Boda Civil', coupleNames: 'Ana & Luis', googleSheetId: null },
      paymentMethod: { label: 'Tarjeta' },
    });
    mockTx.giftContribution.update.mockResolvedValue({});

    const res = await service.handleMercadoPagoWebhook({
      type: 'payment',
      dataId: 'mp-456',
    });
    expect(res).toEqual({
      received: true,
      contributionId: 'c-2',
      status: ContributionStatus.PENDING_VERIFICATION,
    });
  });

  it('exports CSV with UTF-8 BOM and neutralizes formula injection', async () => {
    jest.spyOn(service, 'listAdminContributions').mockResolvedValue({
      summary: {
        totalCount: 1,
        approvedCount: 1,
        pendingCount: 0,
        rejectedCount: 0,
        approvedTotals: { PEN: 100, USD: 0 },
        pendingTotals: { PEN: 0, USD: 0 },
        byEvent: { CIVIL: 1 },
        byMethod: { YAPE: 1 },
      },
      contributions: [
        {
          id: 'c1',
          giftItemId: 'g1',
          methodType: PaymentMethodType.YAPE,
          guestName: '=CMD|calc',
          guestEmail: 'a@b.com',
          guestPhone: '999888777',
          message: '¡Felicidades, Ana & Luis!',
          amount: 100,
          currency: CurrencyCode.PEN,
          status: ContributionStatus.APPROVED,
          operationCode: '12345',
          hasReceipt: true,
          reviewedAt: null,
          reviewNotes: null,
          gatewayProvider: null,
          gatewayStatus: null,
          paidAt: null,
          expiresAt: null,
          createdAt: new Date('2026-12-20T12:00:00.000Z'),
          giftItem: { title: 'Luna de miel', isFreeAmount: false },
          event: { slug: 'boda-civil', title: 'Boda Civil', type: EventType.CIVIL },
          paymentMethod: { label: 'Yape' },
          reviewedBy: { id: 'u1', name: 'Admin', email: 'a@b.com' },
        },
      ],
    });

    const { csv, filename } = await service.exportContributionsCsv(
      'boda-civil',
      {},
    );
    expect(filename).toBe('aportes-regalos-boda-civil.csv');
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"\'=CMD|calc"');
    expect(csv).toContain('"Aprobado"');
  });
});

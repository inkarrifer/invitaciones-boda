import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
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
} from '@prisma/client';
import { JwtPayload } from '../auth/auth.types';
import {
  buildTemplateCsv,
  buildTemplateXlsx,
  normalizeTextKey,
  parseBooleanFlag,
  parseSpreadsheetFile,
  pickFirstValue,
  type BulkImportRowResult,
  type BulkImportSummary,
  type TemplateColumn,
} from '../common/spreadsheet.util';
import { GoogleSheetsService } from '../integrations/google-sheets.service';
import { MailService } from '../integrations/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { CreateCheckoutDto } from './dto/create-checkout.dto';
import { CreateContributionDto } from './dto/create-contribution.dto';
import { CreateGiftItemDto, UpdateGiftItemDto } from './dto/gift-item.dto';
import {
  CreatePaymentMethodDto,
  UpdatePaymentMethodDto,
} from './dto/payment-method.dto';
import { ReviewContributionDto } from './dto/review-contribution.dto';
import { UpdateRegistryDto } from './dto/update-registry.dto';
import { PaymentGatewayService } from './payments/payment-gateway.service';

function formatMoneyForMessage(amount: Prisma.Decimal, currency: CurrencyCode) {
  const symbol = currency === CurrencyCode.USD ? 'US$' : 'S/';
  return `${symbol} ${amount.toFixed(2)}`;
}

function isGiftVisibleForEvent(
  visibleIn: GiftVisibility,
  eventType: EventType,
): boolean {
  if (visibleIn === GiftVisibility.ALL) return true;
  return visibleIn === (eventType as unknown as GiftVisibility);
}

function formatStatusLabel(status: ContributionStatus): string {
  switch (status) {
    case ContributionStatus.APPROVED:
      return 'Aprobado';
    case ContributionStatus.PENDING_VERIFICATION:
      return 'En verificación';
    case ContributionStatus.REJECTED:
      return 'Rechazado';
    case ContributionStatus.CANCELLED:
      return 'Cancelado';
    default:
      return 'Iniciado';
  }
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

@Injectable()
export class GiftsService {
  private readonly logger = new Logger(GiftsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: StorageService,
    private readonly paymentGatewayService: PaymentGatewayService,
    private readonly mailService: MailService,
    private readonly googleSheetsService: GoogleSheetsService,
  ) {}

  isCardGatewayConfigured(): boolean {
    return this.paymentGatewayService.isAnyCardGatewayConfigured();
  }

  private isRegistryOpen(registry: {
    isActive: boolean;
    acceptingContributions: boolean;
    closesAt: Date | null;
  }): boolean {
    if (!registry.isActive || !registry.acceptingContributions) return false;
    if (registry.closesAt && registry.closesAt.getTime() <= Date.now()) {
      return false;
    }
    return true;
  }

  private async ensureRegistryForEvent(eventId: string, existingRegistryId: string | null) {
    if (existingRegistryId) {
      const existing = await this.prisma.giftRegistry.findUnique({
        where: { id: existingRegistryId },
      });
      if (existing) return existing;
    }

    let registry = await this.prisma.giftRegistry.findFirst({
      orderBy: { createdAt: 'asc' },
    });
    if (!registry) {
      registry = await this.prisma.giftRegistry.create({
        data: { name: 'Nuestra Mesa de Regalos' },
      });
    }

    await this.prisma.event.update({
      where: { id: eventId },
      data: { giftRegistryId: registry.id },
    });
    return registry;
  }

  async getPublicGiftsBySlug(slug: string) {
    const event = await this.prisma.event.findFirst({
      where: { slug, isActive: true },
      select: {
        id: true,
        slug: true,
        type: true,
        giftRegistryId: true,
        giftRegistry: {
          select: {
            id: true,
            name: true,
            defaultCurrency: true,
            acceptingContributions: true,
            closesAt: true,
            isActive: true,
          },
        },
      },
    });

    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    if (!event.giftRegistry || !event.giftRegistry.isActive) {
      return {
        registry: null,
        items: [],
        hasPaymentMethods: false,
      };
    }

    const now = new Date();
    const allowedVisibility: GiftVisibility[] = [
      GiftVisibility.ALL,
      event.type === EventType.CIVIL
        ? GiftVisibility.CIVIL
        : GiftVisibility.RELIGIOUS,
    ];

    const [items, activeMethodsCount] = await Promise.all([
      this.prisma.giftItem.findMany({
        where: {
          registryId: event.giftRegistry.id,
          isActive: true,
          visibleIn: { in: allowedVisibility },
        },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        select: {
          id: true,
          title: true,
          description: true,
          category: true,
          price: true,
          currency: true,
          imageUrl: true,
          visibleIn: true,
          allowPartial: true,
          minContribution: true,
          allowOverfund: true,
          isFreeAmount: true,
          deadlineAt: true,
          sortOrder: true,
          contributions: {
            where: {
              OR: [
                { status: ContributionStatus.APPROVED },
                {
                  status: ContributionStatus.PENDING_VERIFICATION,
                  OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
                },
              ],
            },
            select: {
              status: true,
              amount: true,
              currency: true,
              expiresAt: true,
            },
          },
        },
      }),
      this.prisma.giftPaymentMethod.count({
        where: {
          registryId: event.giftRegistry.id,
          isActive: true,
          ...(this.isCardGatewayConfigured()
            ? {}
            : { type: { not: PaymentMethodType.CARD_GATEWAY } }),
        },
      }),
    ]);

    const mappedItems = items.map((item) => {
      const priceDec = new Prisma.Decimal(item.price);
      const raisedDec = item.contributions
        .filter(
          (c) =>
            c.status === ContributionStatus.APPROVED &&
            c.currency === item.currency,
        )
        .reduce((acc, c) => acc.plus(c.amount), new Prisma.Decimal(0));

      const hasPendingReservation =
        !item.isFreeAmount &&
        !item.allowPartial &&
        item.contributions.some(
          (c) => c.status === ContributionStatus.PENDING_VERIFICATION,
        );

      const remainingDec = item.isFreeAmount
        ? new Prisma.Decimal(0)
        : Prisma.Decimal.max(0, priceDec.minus(raisedDec));

      const isGoalReached =
        !item.isFreeAmount && raisedDec.greaterThanOrEqualTo(priceDec);

      return {
        id: item.id,
        title: item.title,
        description: item.description,
        category: item.category,
        price: priceDec.toNumber(),
        currency: item.currency,
        imageUrl: item.imageUrl,
        allowPartial: item.allowPartial,
        minContribution: item.minContribution
          ? new Prisma.Decimal(item.minContribution).toNumber()
          : null,
        allowOverfund: item.allowOverfund,
        isFreeAmount: item.isFreeAmount,
        deadlineAt: item.deadlineAt,
        isDeadlinePassed: Boolean(
          item.deadlineAt && item.deadlineAt.getTime() <= Date.now(),
        ),
        sortOrder: item.sortOrder,
        raisedAmount: raisedDec.toNumber(),
        remainingAmount: remainingDec.toNumber(),
        isGoalReached,
        isReserved: !isGoalReached && hasPendingReservation,
      };
    });

    return {
      registry: {
        name: event.giftRegistry.name,
        defaultCurrency: event.giftRegistry.defaultCurrency,
        acceptingContributions: event.giftRegistry.acceptingContributions,
        closesAt: event.giftRegistry.closesAt,
        isOpen: this.isRegistryOpen(event.giftRegistry),
      },
      items: mappedItems,
      hasPaymentMethods: activeMethodsCount > 0,
    };
  }

  async getPublicPaymentMethods(slug: string) {
    const event = await this.prisma.event.findFirst({
      where: { slug, isActive: true },
      select: {
        giftRegistryId: true,
        giftRegistry: { select: { id: true, isActive: true } },
      },
    });

    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    if (!event.giftRegistry || !event.giftRegistry.isActive) {
      return [];
    }

    const gatewayReady = this.isCardGatewayConfigured();
    return this.prisma.giftPaymentMethod.findMany({
      where: {
        registryId: event.giftRegistry.id,
        isActive: true,
        ...(gatewayReady
          ? {}
          : { type: { not: PaymentMethodType.CARD_GATEWAY } }),
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        type: true,
        label: true,
        currency: true,
        phoneNumber: true,
        accountHolder: true,
        bankName: true,
        accountNumber: true,
        cci: true,
        qrImageUrl: true,
        provider: true,
        instructions: true,
      },
    });
  }

  async createManualContribution(
    slug: string,
    giftId: string,
    dto: CreateContributionDto,
    receiptFile?: Express.Multer.File,
  ) {
    const amountDec = new Prisma.Decimal(dto.amount);
    if (amountDec.lessThanOrEqualTo(0)) {
      throw new BadRequestException('El monto debe ser mayor a 0.');
    }

    const event = await this.prisma.event.findFirst({
      where: { slug, isActive: true },
      select: {
        id: true,
        slug: true,
        type: true,
        title: true,
        coupleNames: true,
        whatsappNumber: true,
        googleSheetId: true,
        giftRegistry: true,
      },
    });

    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    if (!event.giftRegistry || !this.isRegistryOpen(event.giftRegistry)) {
      throw new BadRequestException(
        'La mesa de regalos no está recibiendo aportes en este momento.',
      );
    }

    const paymentMethod = await this.prisma.giftPaymentMethod.findFirst({
      where: {
        id: dto.paymentMethodId,
        registryId: event.giftRegistry.id,
        isActive: true,
      },
    });

    if (!paymentMethod) {
      throw new NotFoundException('Método de pago no disponible.');
    }

    if (paymentMethod.type === PaymentMethodType.CARD_GATEWAY) {
      throw new BadRequestException(
        'Los pagos con tarjeta se procesan mediante la pasarela de pago.',
      );
    }

    const uploadedReceipt = receiptFile
      ? await this.storageService.uploadPrivateFile(
          receiptFile,
          `gifts/${event.slug}`,
        )
      : null;

    const now = new Date();
    const reservationTtlMs =
      event.giftRegistry.reservationTtlHours * 60 * 60 * 1000;

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const gift = await tx.giftItem.findFirst({
          where: {
            id: giftId,
            registryId: event.giftRegistry!.id,
            isActive: true,
          },
          include: {
            contributions: {
              where: {
                OR: [
                  { status: ContributionStatus.APPROVED },
                  {
                    status: ContributionStatus.PENDING_VERIFICATION,
                    OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
                  },
                ],
              },
              select: { status: true, amount: true, currency: true },
            },
          },
        });

        if (!gift || !isGiftVisibleForEvent(gift.visibleIn, event.type)) {
          throw new NotFoundException('Regalo no encontrado o no disponible.');
        }

        if (gift.deadlineAt && gift.deadlineAt.getTime() <= Date.now()) {
          throw new BadRequestException(
            'El plazo para aportar a este regalo ya finalizó.',
          );
        }

        const currency = dto.currency ?? paymentMethod.currency ?? gift.currency;
        if (!gift.isFreeAmount && currency !== gift.currency) {
          throw new BadRequestException(
            `Este regalo recibe aportes en ${gift.currency}. Selecciona una cuenta en ${gift.currency}.`,
          );
        }

        if (paymentMethod.currency && currency !== paymentMethod.currency) {
          throw new BadRequestException(
            `El método "${paymentMethod.label}" acepta únicamente ${paymentMethod.currency}.`,
          );
        }

        if (!gift.isFreeAmount) {
          const priceDec = new Prisma.Decimal(gift.price);
          const raisedDec = gift.contributions
            .filter(
              (c) =>
                c.status === ContributionStatus.APPROVED &&
                c.currency === gift.currency,
            )
            .reduce((acc, c) => acc.plus(c.amount), new Prisma.Decimal(0));
          const remainingDec = Prisma.Decimal.max(0, priceDec.minus(raisedDec));

          if (!gift.allowOverfund && remainingDec.lessThanOrEqualTo(0)) {
            throw new ConflictException(
              'Este regalo ya alcanzó su meta. ¡Puedes elegir otro o aportar en Lluvia de sobres!',
            );
          }

          if (!gift.allowPartial) {
            const hasReservation = gift.contributions.some(
              (c) => c.status === ContributionStatus.PENDING_VERIFICATION,
            );
            if (hasReservation) {
              throw new ConflictException(
                'Este regalo se encuentra temporalmente en verificación por otro invitado.',
              );
            }
            if (!amountDec.equals(remainingDec)) {
              throw new BadRequestException(
                `Este regalo requiere el aporte completo de ${formatMoneyForMessage(remainingDec, gift.currency)}.`,
              );
            }
          } else {
            if (gift.minContribution) {
              const minDec = new Prisma.Decimal(gift.minContribution);
              if (
                remainingDec.greaterThanOrEqualTo(minDec) &&
                amountDec.lessThan(minDec)
              ) {
                throw new BadRequestException(
                  `El aporte mínimo para este regalo es ${formatMoneyForMessage(minDec, gift.currency)}.`,
                );
              }
            }
            if (!gift.allowOverfund && amountDec.greaterThan(remainingDec)) {
              throw new BadRequestException(
                `El monto supera el saldo pendiente de ${formatMoneyForMessage(remainingDec, gift.currency)}.`,
              );
            }
          }
        }

        const expiresAt =
          !gift.isFreeAmount && !gift.allowPartial
            ? new Date(now.getTime() + reservationTtlMs)
            : null;

        const contribution = await tx.giftContribution.create({
          data: {
            giftItemId: gift.id,
            eventId: event.id,
            paymentMethodId: paymentMethod.id,
            methodType: paymentMethod.type,
            guestName: dto.guestName.trim(),
            guestEmail: dto.guestEmail?.trim().toLowerCase() || null,
            guestPhone: dto.guestPhone?.trim() || null,
            message: dto.message?.trim() || null,
            amount: amountDec,
            currency,
            status: ContributionStatus.PENDING_VERIFICATION,
            operationCode: dto.operationCode?.trim() || null,
            receiptStorageKey: uploadedReceipt?.storageKey || null,
            expiresAt,
          },
          select: {
            id: true,
            amount: true,
            currency: true,
            status: true,
            operationCode: true,
            createdAt: true,
          },
        });

        return { contribution, giftTitle: gift.title };
      });

      const whatsappUrl = this.buildContributionWhatsappUrl({
        whatsappNumber: event.whatsappNumber,
        coupleNames: event.coupleNames,
        guestName: dto.guestName.trim(),
        giftTitle: created.giftTitle,
        amount: amountDec,
        currency: created.contribution.currency,
        methodLabel: paymentMethod.label,
        operationCode: created.contribution.operationCode,
      });

      void this.dispatchGiftNotifications({
        contributionId: created.contribution.id,
        googleSheetId: event.googleSheetId,
        createdAt: created.contribution.createdAt,
        eventTitle: event.title,
        coupleNames: event.coupleNames,
        giftTitle: created.giftTitle,
        guestName: dto.guestName.trim(),
        guestEmail: dto.guestEmail?.trim().toLowerCase() || null,
        guestPhone: dto.guestPhone?.trim() || null,
        amount: amountDec.toNumber(),
        currency: created.contribution.currency,
        methodLabel: paymentMethod.label,
        status: created.contribution.status,
        operationCode: created.contribution.operationCode,
        message: dto.message?.trim() || null,
        hasReceipt: Boolean(uploadedReceipt),
        notifyCouple: true,
        sendThankYouToGuest: false,
        syncSheet: true,
      });

      return {
        id: created.contribution.id,
        giftTitle: created.giftTitle,
        amount: amountDec.toNumber(),
        currency: created.contribution.currency,
        methodLabel: paymentMethod.label,
        status: created.contribution.status,
        hasReceipt: Boolean(uploadedReceipt),
        whatsappUrl,
        createdAt: created.contribution.createdAt,
      };
    } catch (error) {
      if (uploadedReceipt) {
        await this.storageService.deletePrivateFile(uploadedReceipt.storageKey);
      }
      throw error;
    }
  }

  private buildContributionWhatsappUrl(params: {
    whatsappNumber: string | null;
    coupleNames: string;
    guestName: string;
    giftTitle: string;
    amount: Prisma.Decimal;
    currency: CurrencyCode;
    methodLabel: string;
    operationCode: string | null;
  }): string | null {
    const digits = params.whatsappNumber?.replace(/\D/g, '');
    if (!digits) return null;

    const amountText = formatMoneyForMessage(params.amount, params.currency);
    const opPart = params.operationCode
      ? ` (N° op: ${params.operationCode})`
      : '';
    const text = `¡Hola ${params.coupleNames}! Soy ${params.guestName}. Acabo de registrar un aporte de ${amountText} mediante ${params.methodLabel}${opPart} para "${params.giftTitle}". ¡Muchas felicidades!`;
    return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
  }

  // ==========================================================
  // Card Gateway Checkout & Webhook (Slice 6C — Checkout Pro)
  // ==========================================================

  async createCardCheckout(
    slug: string,
    giftId: string,
    dto: CreateCheckoutDto,
  ) {
    const amountDec = new Prisma.Decimal(dto.amount);
    if (amountDec.lessThanOrEqualTo(0)) {
      throw new BadRequestException('El monto debe ser mayor a 0.');
    }

    const event = await this.prisma.event.findFirst({
      where: { slug, isActive: true },
      select: {
        id: true,
        slug: true,
        type: true,
        coupleNames: true,
        giftRegistry: true,
      },
    });

    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    if (!event.giftRegistry || !this.isRegistryOpen(event.giftRegistry)) {
      throw new BadRequestException(
        'La mesa de regalos no está recibiendo aportes en este momento.',
      );
    }

    const cardMethod = await this.prisma.giftPaymentMethod.findFirst({
      where: {
        registryId: event.giftRegistry.id,
        type: PaymentMethodType.CARD_GATEWAY,
        isActive: true,
        ...(dto.paymentMethodId ? { id: dto.paymentMethodId } : {}),
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });

    const provider = cardMethod?.provider ?? PaymentProvider.MERCADOPAGO_PRO;
    if (!this.paymentGatewayService.isConfigured(provider)) {
      throw new BadRequestException(
        'El pago con tarjeta aún no está habilitado. Puedes usar Yape, Plin o Transferencia.',
      );
    }

    const now = new Date();
    const created = await this.prisma.$transaction(async (tx) => {
      const gift = await tx.giftItem.findFirst({
        where: {
          id: giftId,
          registryId: event.giftRegistry!.id,
          isActive: true,
        },
        include: {
          contributions: {
            where: {
              OR: [
                { status: ContributionStatus.APPROVED },
                {
                  status: ContributionStatus.PENDING_VERIFICATION,
                  OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
                },
              ],
            },
            select: { status: true, amount: true, currency: true },
          },
        },
      });

      if (!gift || !isGiftVisibleForEvent(gift.visibleIn, event.type)) {
        throw new NotFoundException('Regalo no encontrado o no disponible.');
      }

      if (gift.deadlineAt && gift.deadlineAt.getTime() <= Date.now()) {
        throw new BadRequestException(
          'El plazo para aportar a este regalo ya finalizó.',
        );
      }

      if (!gift.isFreeAmount) {
        const priceDec = new Prisma.Decimal(gift.price);
        const raisedDec = gift.contributions
          .filter(
            (c) =>
              c.status === ContributionStatus.APPROVED &&
              c.currency === gift.currency,
          )
          .reduce((acc, c) => acc.plus(c.amount), new Prisma.Decimal(0));
        const remainingDec = Prisma.Decimal.max(0, priceDec.minus(raisedDec));

        if (!gift.allowOverfund && remainingDec.lessThanOrEqualTo(0)) {
          throw new ConflictException('Este regalo ya alcanzó su meta.');
        }

        if (!gift.allowPartial) {
          const hasReservation = gift.contributions.some(
            (c) => c.status === ContributionStatus.PENDING_VERIFICATION,
          );
          if (hasReservation) {
            throw new ConflictException(
              'Este regalo se encuentra en verificación por otro invitado.',
            );
          }
          if (!amountDec.equals(remainingDec)) {
            throw new BadRequestException(
              `Este regalo requiere el aporte completo de ${formatMoneyForMessage(remainingDec, gift.currency)}.`,
            );
          }
        } else {
          if (gift.minContribution) {
            const minDec = new Prisma.Decimal(gift.minContribution);
            if (
              remainingDec.greaterThanOrEqualTo(minDec) &&
              amountDec.lessThan(minDec)
            ) {
              throw new BadRequestException(
                `El aporte mínimo es ${formatMoneyForMessage(minDec, gift.currency)}.`,
              );
            }
          }
          if (!gift.allowOverfund && amountDec.greaterThan(remainingDec)) {
            throw new BadRequestException(
              `El monto supera el saldo pendiente de ${formatMoneyForMessage(remainingDec, gift.currency)}.`,
            );
          }
        }
      }

      const contribution = await tx.giftContribution.create({
        data: {
          giftItemId: gift.id,
          eventId: event.id,
          paymentMethodId: cardMethod?.id ?? null,
          methodType: PaymentMethodType.CARD_GATEWAY,
          gatewayProvider: provider,
          guestName: dto.guestName.trim(),
          guestEmail: dto.guestEmail?.trim().toLowerCase() || null,
          guestPhone: dto.guestPhone?.trim() || null,
          message: dto.message?.trim() || null,
          amount: amountDec,
          currency: gift.currency,
          status: ContributionStatus.INITIATED,
        },
        select: { id: true, currency: true },
      });

      return { contribution, gift };
    });

    try {
      const session = await this.paymentGatewayService.createCheckout(
        provider,
        {
          contributionId: created.contribution.id,
          giftItemId: created.gift.id,
          giftTitle: created.gift.title,
          giftDescription: created.gift.description,
          eventSlug: event.slug,
          coupleNames: event.coupleNames,
          guestName: dto.guestName.trim(),
          guestEmail: dto.guestEmail?.trim().toLowerCase() || null,
          amount: amountDec.toNumber(),
          currency: created.contribution.currency,
        },
      );

      await this.prisma.giftContribution.update({
        where: { id: created.contribution.id },
        data: {
          gatewayMetadata: {
            preferenceId: session.preferenceId,
            sandbox: session.sandbox,
          },
        },
      });

      return {
        contributionId: created.contribution.id,
        provider: session.provider,
        checkoutUrl: session.checkoutUrl,
        sandbox: session.sandbox,
      };
    } catch (error) {
      await this.prisma.giftContribution.update({
        where: { id: created.contribution.id },
        data: { status: ContributionStatus.CANCELLED },
      });
      throw error;
    }
  }

  async handleMercadoPagoWebhook(params: {
    type?: string;
    dataId?: string;
    signatureHeader?: string;
    requestIdHeader?: string;
  }) {
    const normalizedType = (params.type || '').toLowerCase();
    const isPaymentEvent =
      normalizedType === 'payment' || normalizedType.startsWith('payment.');

    if (!isPaymentEvent || !params.dataId) {
      return { received: true, ignored: true };
    }

    const validSignature = this.paymentGatewayService.verifyWebhookSignature(
      PaymentProvider.MERCADOPAGO_PRO,
      {
        signatureHeader: params.signatureHeader,
        requestIdHeader: params.requestIdHeader,
        dataId: params.dataId,
      },
    );

    if (!validSignature) {
      throw new UnauthorizedException('Firma de webhook inválida.');
    }

    if (
      !this.paymentGatewayService.isConfigured(PaymentProvider.MERCADOPAGO_PRO)
    ) {
      this.logger.warn(
        'Webhook Mercado Pago recibido pero MP_ACCESS_TOKEN no está configurado.',
      );
      return { received: true, configured: false };
    }

    const payment = await this.paymentGatewayService.fetchPayment(
      PaymentProvider.MERCADOPAGO_PRO,
      params.dataId,
    );

    const webhookResult = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.giftContribution.findFirst({
        where: {
          OR: [
            { gatewayPaymentId: payment.paymentId },
            ...(payment.externalReference
              ? [{ id: payment.externalReference }]
              : []),
          ],
        },
        include: {
          giftItem: { select: { title: true } },
          event: {
            select: { title: true, coupleNames: true, googleSheetId: true },
          },
          paymentMethod: { select: { label: true } },
        },
      });

      if (!existing) {
        this.logger.warn(
          `Webhook MP pago ${payment.paymentId} sin contribución asociada (external_reference=${payment.externalReference}).`,
        );
        return { received: true, matched: false, notify: null };
      }

      if (
        existing.status === ContributionStatus.APPROVED &&
        existing.gatewayPaymentId === payment.paymentId &&
        payment.mappedStatus === ContributionStatus.APPROVED
      ) {
        return { received: true, idempotent: true, notify: null };
      }

      let nextStatus = payment.mappedStatus;
      if (nextStatus === ContributionStatus.APPROVED) {
        const expectedAmount = new Prisma.Decimal(existing.amount);
        const paidAmount = new Prisma.Decimal(payment.amount);
        if (
          payment.currency !== existing.currency ||
          paidAmount.plus('0.01').lessThan(expectedAmount)
        ) {
          this.logger.error(
            `Discrepancia de monto/moneda en pago MP ${payment.paymentId}: esperado ${expectedAmount} ${existing.currency}, recibido ${paidAmount} ${payment.currency}.`,
          );
          nextStatus = ContributionStatus.PENDING_VERIFICATION;
        }
      }

      const prevMeta =
        existing.gatewayMetadata &&
        typeof existing.gatewayMetadata === 'object' &&
        !Array.isArray(existing.gatewayMetadata)
          ? (existing.gatewayMetadata as Record<string, unknown>)
          : {};

      await tx.giftContribution.update({
        where: { id: existing.id },
        data: {
          gatewayPaymentId: payment.paymentId,
          gatewayStatus: payment.rawStatus,
          status: nextStatus,
          paidAt:
            nextStatus === ContributionStatus.APPROVED
              ? (payment.paidAt ?? existing.paidAt ?? new Date())
              : existing.paidAt,
          expiresAt: null,
          gatewayMetadata: {
            ...prevMeta,
            ...payment.metadata,
          } as Prisma.InputJsonValue,
        },
      });

      const becameApproved =
        existing.status !== ContributionStatus.APPROVED &&
        nextStatus === ContributionStatus.APPROVED;

      return {
        received: true,
        contributionId: existing.id,
        status: nextStatus,
        notify: becameApproved
          ? {
              contributionId: existing.id,
              googleSheetId: existing.event.googleSheetId,
              createdAt: existing.createdAt,
              eventTitle: existing.event.title,
              coupleNames: existing.event.coupleNames,
              giftTitle: existing.giftItem.title,
              guestName: existing.guestName,
              guestEmail: existing.guestEmail,
              guestPhone: existing.guestPhone,
              amount: new Prisma.Decimal(existing.amount).toNumber(),
              currency: existing.currency,
              methodLabel:
                existing.paymentMethod?.label || 'Tarjeta (Mercado Pago)',
              status: nextStatus,
              operationCode: payment.paymentId,
              message: existing.message,
              hasReceipt: false,
              notifyCouple: true,
              sendThankYouToGuest: true,
              syncSheet: true,
            }
          : null,
      };
    });

    if (webhookResult.notify) {
      void this.dispatchGiftNotifications(webhookResult.notify);
    }

    const { notify, ...response } = webhookResult;
    return response;
  }

  private async dispatchGiftNotifications(params: {
    contributionId: string;
    googleSheetId: string | null;
    createdAt: Date;
    eventTitle: string;
    coupleNames: string;
    giftTitle: string;
    guestName: string;
    guestEmail: string | null;
    guestPhone: string | null;
    amount: number;
    currency: string;
    methodLabel: string;
    status: ContributionStatus;
    operationCode: string | null;
    message: string | null;
    hasReceipt: boolean;
    notifyCouple: boolean;
    sendThankYouToGuest: boolean;
    syncSheet: boolean;
  }): Promise<void> {
    try {
      const statusLabel = formatStatusLabel(params.status);
      const emailPayload = {
        eventTitle: params.eventTitle,
        coupleNames: params.coupleNames,
        giftTitle: params.giftTitle,
        guestName: params.guestName,
        guestEmail: params.guestEmail,
        guestPhone: params.guestPhone,
        amount: params.amount,
        currency: params.currency,
        methodLabel: params.methodLabel,
        statusLabel,
        operationCode: params.operationCode,
        message: params.message,
        hasReceipt: params.hasReceipt,
      };

      const tasks: Promise<unknown>[] = [];
      if (params.notifyCouple) {
        tasks.push(this.mailService.sendGiftContributionNotification(emailPayload));
      }
      if (params.sendThankYouToGuest && params.guestEmail) {
        tasks.push(this.mailService.sendGiftThankYou(emailPayload));
      }
      if (params.syncSheet) {
        tasks.push(
          this.googleSheetsService
            .appendGiftRow({
              googleSheetId: params.googleSheetId,
              createdAt: params.createdAt,
              eventTitle: params.eventTitle,
              giftTitle: params.giftTitle,
              guestName: params.guestName,
              amount: params.amount,
              currency: params.currency,
              methodLabel: params.methodLabel,
              statusLabel,
              operationCode: params.operationCode,
              guestPhone: params.guestPhone,
              guestEmail: params.guestEmail,
              message: params.message,
            })
            .then(async (res) => {
              if (res.synced) {
                await this.prisma.giftContribution.update({
                  where: { id: params.contributionId },
                  data: { sheetSynced: true },
                });
              }
            }),
        );
      }

      await Promise.all(tasks);
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : 'Error notificaciones regalo';
      this.logger.error(
        `Error inesperado en notificaciones de regalo (${params.contributionId}): ${msg}`,
      );
    }
  }

  async getPublicContributionStatus(
    slug: string,
    contributionId: string,
    paymentId?: string,
  ) {
    let contribution = await this.prisma.giftContribution.findFirst({
      where: {
        id: contributionId,
        event: { slug, isActive: true },
      },
      include: {
        giftItem: { select: { title: true } },
        event: {
          select: { title: true, coupleNames: true, googleSheetId: true },
        },
        paymentMethod: { select: { label: true } },
      },
    });

    if (!contribution) {
      throw new NotFoundException('Aporte no encontrado');
    }

    // Respaldo seguro: si el webhook aún no llegó pero MP envió payment_id en la URL de retorno,
    // consultamos directamente a la API oficial de Mercado Pago antes de actualizar estado.
    const cleanPaymentId = paymentId?.trim();
    if (
      cleanPaymentId &&
      /^\d+$/.test(cleanPaymentId) &&
      contribution.methodType === PaymentMethodType.CARD_GATEWAY &&
      contribution.status !== ContributionStatus.APPROVED &&
      this.paymentGatewayService.isConfigured(PaymentProvider.MERCADOPAGO_PRO)
    ) {
      try {
        const payment = await this.paymentGatewayService.fetchPayment(
          PaymentProvider.MERCADOPAGO_PRO,
          cleanPaymentId,
        );
        if (payment.externalReference === contribution.id) {
          let nextStatus = payment.mappedStatus;
          if (nextStatus === ContributionStatus.APPROVED) {
            const expectedAmount = new Prisma.Decimal(contribution.amount);
            const paidAmount = new Prisma.Decimal(payment.amount);
            if (
              payment.currency !== contribution.currency ||
              paidAmount.plus('0.01').lessThan(expectedAmount)
            ) {
              nextStatus = ContributionStatus.PENDING_VERIFICATION;
            }
          }

          const becameApproved = nextStatus === ContributionStatus.APPROVED;

          const prevMeta =
            contribution.gatewayMetadata &&
            typeof contribution.gatewayMetadata === 'object' &&
            !Array.isArray(contribution.gatewayMetadata)
              ? (contribution.gatewayMetadata as Record<string, unknown>)
              : {};

          const updated = await this.prisma.giftContribution.update({
            where: { id: contribution.id },
            data: {
              gatewayPaymentId: payment.paymentId,
              gatewayStatus: payment.rawStatus,
              status: nextStatus,
              paidAt:
                nextStatus === ContributionStatus.APPROVED
                  ? (payment.paidAt ?? contribution.paidAt ?? new Date())
                  : contribution.paidAt,
              expiresAt: null,
              gatewayMetadata: {
                ...prevMeta,
                ...payment.metadata,
              } as Prisma.InputJsonValue,
            },
            include: {
              giftItem: { select: { title: true } },
              event: {
                select: {
                  title: true,
                  coupleNames: true,
                  googleSheetId: true,
                },
              },
              paymentMethod: { select: { label: true } },
            },
          });
          contribution = updated;

          if (becameApproved) {
            void this.dispatchGiftNotifications({
              contributionId: updated.id,
              googleSheetId: updated.event.googleSheetId,
              createdAt: updated.createdAt,
              eventTitle: updated.event.title,
              coupleNames: updated.event.coupleNames,
              giftTitle: updated.giftItem.title,
              guestName: updated.guestName,
              guestEmail: updated.guestEmail,
              guestPhone: updated.guestPhone,
              amount: new Prisma.Decimal(updated.amount).toNumber(),
              currency: updated.currency,
              methodLabel:
                updated.paymentMethod?.label || 'Tarjeta (Mercado Pago)',
              status: nextStatus,
              operationCode: payment.paymentId,
              message: updated.message,
              hasReceipt: false,
              notifyCouple: true,
              sendThankYouToGuest: true,
              syncSheet: true,
            });
          }
        }
      } catch (err) {
        this.logger.warn(
          `No se pudo sincronizar estado MP desde retorno (${cleanPaymentId}): ${
            err instanceof Error ? err.message : 'error'
          }`,
        );
      }
    }

    return {
      id: contribution.id,
      status: contribution.status,
      methodType: contribution.methodType,
      amount: new Prisma.Decimal(contribution.amount).toNumber(),
      currency: contribution.currency,
      gatewayStatus: contribution.gatewayStatus,
      paidAt: contribution.paidAt,
      giftTitle: contribution.giftItem.title,
    };
  }

  // ==========================================================
  // Admin methods
  // ==========================================================

  async getAdminRegistryByEventSlug(slug: string) {
    const event = await this.prisma.event.findUnique({
      where: { slug },
      select: { id: true, slug: true, title: true, giftRegistryId: true },
    });
    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    const registry = await this.ensureRegistryForEvent(
      event.id,
      event.giftRegistryId,
    );

    const [items, paymentMethods, linkedEvents] = await Promise.all([
      this.prisma.giftItem.findMany({
        where: { registryId: registry.id },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        include: {
          contributions: {
            where: {
              status: {
                in: [
                  ContributionStatus.APPROVED,
                  ContributionStatus.PENDING_VERIFICATION,
                ],
              },
            },
            select: {
              status: true,
              amount: true,
              currency: true,
            },
          },
        },
      }),
      this.prisma.giftPaymentMethod.findMany({
        where: { registryId: registry.id },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      }),
      this.prisma.event.findMany({
        where: { giftRegistryId: registry.id },
        select: { slug: true, title: true, type: true },
        orderBy: { eventDate: 'asc' },
      }),
    ]);

    return {
      registry: {
        ...registry,
        isOpen: this.isRegistryOpen(registry),
        linkedEvents,
      },
      gatewayConfigured: this.isCardGatewayConfigured(),
      gatewayStatus: this.paymentGatewayService.getConfigStatus(),
      items: items.map((item) => {
        const raised = item.contributions
          .filter(
            (c) =>
              c.status === ContributionStatus.APPROVED &&
              c.currency === item.currency,
          )
          .reduce((acc, c) => acc.plus(c.amount), new Prisma.Decimal(0));
        const pending = item.contributions
          .filter(
            (c) =>
              c.status === ContributionStatus.PENDING_VERIFICATION &&
              c.currency === item.currency,
          )
          .reduce((acc, c) => acc.plus(c.amount), new Prisma.Decimal(0));

        return {
          id: item.id,
          registryId: item.registryId,
          title: item.title,
          description: item.description,
          category: item.category,
          price: new Prisma.Decimal(item.price).toNumber(),
          currency: item.currency,
          imageUrl: item.imageUrl,
          visibleIn: item.visibleIn,
          allowPartial: item.allowPartial,
          minContribution: item.minContribution
            ? new Prisma.Decimal(item.minContribution).toNumber()
            : null,
          allowOverfund: item.allowOverfund,
          isFreeAmount: item.isFreeAmount,
          sortOrder: item.sortOrder,
          isActive: item.isActive,
          raisedAmount: raised.toNumber(),
          pendingAmount: pending.toNumber(),
          approvedCount: item.contributions.filter(
            (c) => c.status === ContributionStatus.APPROVED,
          ).length,
          pendingCount: item.contributions.filter(
            (c) => c.status === ContributionStatus.PENDING_VERIFICATION,
          ).length,
        };
      }),
      paymentMethods: paymentMethods.map(({ qrStorageKey, ...rest }) => rest),
    };
  }

  async updateAdminRegistry(slug: string, dto: UpdateRegistryDto) {
    const event = await this.prisma.event.findUnique({
      where: { slug },
      select: { id: true, giftRegistryId: true },
    });
    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    const registry = await this.ensureRegistryForEvent(
      event.id,
      event.giftRegistryId,
    );

    const updated = await this.prisma.giftRegistry.update({
      where: { id: registry.id },
      data: {
        name: dto.name?.trim(),
        defaultCurrency: dto.defaultCurrency,
        acceptingContributions: dto.acceptingContributions,
        closesAt:
          dto.closesAt === undefined
            ? undefined
            : dto.closesAt
              ? new Date(dto.closesAt)
              : null,
        reservationTtlHours: dto.reservationTtlHours,
        isActive: dto.isActive,
      },
    });

    return { ...updated, isOpen: this.isRegistryOpen(updated) };
  }

  async createGiftItem(slug: string, dto: CreateGiftItemDto) {
    const event = await this.prisma.event.findUnique({
      where: { slug },
      select: { id: true, giftRegistryId: true },
    });
    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    const registry = await this.ensureRegistryForEvent(
      event.id,
      event.giftRegistryId,
    );

    const isFreeAmount = dto.isFreeAmount ?? false;
    const priceDec = new Prisma.Decimal(dto.price);
    if (!isFreeAmount && priceDec.lessThanOrEqualTo(0)) {
      throw new BadRequestException(
        'El precio debe ser mayor a 0 (o marca el regalo como Aporte libre).',
      );
    }

    const count = await this.prisma.giftItem.count({
      where: { registryId: registry.id },
    });

    const created = await this.prisma.giftItem.create({
      data: {
        registryId: registry.id,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        category: dto.category?.trim() || null,
        price: isFreeAmount ? new Prisma.Decimal(0) : priceDec,
        currency: dto.currency ?? registry.defaultCurrency,
        visibleIn: dto.visibleIn ?? GiftVisibility.ALL,
        allowPartial: isFreeAmount ? true : (dto.allowPartial ?? true),
        minContribution: dto.minContribution
          ? new Prisma.Decimal(dto.minContribution)
          : null,
        allowOverfund: isFreeAmount ? true : (dto.allowOverfund ?? false),
        isFreeAmount,
        deadlineAt: dto.deadlineAt ? new Date(dto.deadlineAt) : null,
        sortOrder: dto.sortOrder ?? count,
        isActive: dto.isActive ?? true,
      },
    });

    return {
      ...created,
      price: new Prisma.Decimal(created.price).toNumber(),
      minContribution: created.minContribution
        ? new Prisma.Decimal(created.minContribution).toNumber()
        : null,
    };
  }

  async updateGiftItem(id: string, dto: UpdateGiftItemDto) {
    const existing = await this.prisma.giftItem.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Regalo no encontrado');
    }

    const isFreeAmount = dto.isFreeAmount ?? existing.isFreeAmount;
    const priceDec =
      dto.price !== undefined
        ? new Prisma.Decimal(dto.price)
        : new Prisma.Decimal(existing.price);

    if (!isFreeAmount && priceDec.lessThanOrEqualTo(0)) {
      throw new BadRequestException(
        'El precio debe ser mayor a 0 (o marca el regalo como Aporte libre).',
      );
    }

    const updated = await this.prisma.giftItem.update({
      where: { id },
      data: {
        title: dto.title?.trim(),
        description:
          dto.description === undefined
            ? undefined
            : dto.description?.trim() || null,
        category:
          dto.category === undefined ? undefined : dto.category?.trim() || null,
        price: isFreeAmount ? new Prisma.Decimal(0) : priceDec,
        currency: dto.currency,
        visibleIn: dto.visibleIn,
        allowPartial: isFreeAmount ? true : dto.allowPartial,
        minContribution:
          dto.minContribution === undefined
            ? undefined
            : dto.minContribution
              ? new Prisma.Decimal(dto.minContribution)
              : null,
        allowOverfund: isFreeAmount ? true : dto.allowOverfund,
        isFreeAmount,
        deadlineAt:
          dto.deadlineAt === undefined
            ? undefined
            : dto.deadlineAt
              ? new Date(dto.deadlineAt)
              : null,
        sortOrder: dto.sortOrder,
        isActive: dto.isActive,
      },
    });

    return {
      ...updated,
      price: new Prisma.Decimal(updated.price).toNumber(),
      minContribution: updated.minContribution
        ? new Prisma.Decimal(updated.minContribution).toNumber()
        : null,
    };
  }

  async deleteGiftItem(id: string) {
    const existing = await this.prisma.giftItem.findUnique({
      where: { id },
      include: { _count: { select: { contributions: true } } },
    });
    if (!existing) {
      throw new NotFoundException('Regalo no encontrado');
    }

    if (existing._count.contributions > 0) {
      throw new ConflictException(
        'No se puede eliminar un regalo que ya tiene aportes registrados. Desactívalo para ocultarlo sin perder el historial.',
      );
    }

    await this.prisma.giftItem.delete({ where: { id } });
    if (existing.imageStorageKey) {
      await this.storageService.deleteImage(existing.imageStorageKey);
    }

    return { deleted: true, id };
  }

  async uploadGiftItemImage(id: string, file: Express.Multer.File) {
    const existing = await this.prisma.giftItem.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Regalo no encontrado');
    }

    const uploaded = await this.storageService.uploadImage(
      file,
      `gifts/${existing.registryId}/items`,
    );

    const updated = await this.prisma.giftItem.update({
      where: { id },
      data: {
        imageUrl: uploaded.url,
        imageStorageKey: uploaded.storageKey,
      },
      select: { id: true, imageUrl: true },
    });

    if (existing.imageStorageKey) {
      await this.storageService.deleteImage(existing.imageStorageKey);
    }

    return updated;
  }

  async deleteGiftItemImage(id: string) {
    const existing = await this.prisma.giftItem.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Regalo no encontrado');
    }

    if (existing.imageStorageKey) {
      await this.storageService.deleteImage(existing.imageStorageKey);
    }

    return this.prisma.giftItem.update({
      where: { id },
      data: { imageUrl: null, imageStorageKey: null },
      select: { id: true, imageUrl: true },
    });
  }

  async createPaymentMethod(slug: string, dto: CreatePaymentMethodDto) {
    const event = await this.prisma.event.findUnique({
      where: { slug },
      select: { id: true, giftRegistryId: true },
    });
    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    const registry = await this.ensureRegistryForEvent(
      event.id,
      event.giftRegistryId,
    );

    const count = await this.prisma.giftPaymentMethod.count({
      where: { registryId: registry.id },
    });

    const created = await this.prisma.giftPaymentMethod.create({
      data: {
        registryId: registry.id,
        type: dto.type,
        label: dto.label.trim(),
        currency: dto.currency ?? null,
        phoneNumber: dto.phoneNumber?.trim() || null,
        accountHolder: dto.accountHolder?.trim() || null,
        bankName: dto.bankName?.trim() || null,
        accountNumber: dto.accountNumber?.trim() || null,
        cci: dto.cci?.trim() || null,
        provider: dto.provider ?? null,
        instructions: dto.instructions?.trim() || null,
        sortOrder: dto.sortOrder ?? count,
        isActive: dto.isActive ?? true,
      },
    });

    const { qrStorageKey, ...safe } = created;
    return safe;
  }

  async updatePaymentMethod(id: string, dto: UpdatePaymentMethodDto) {
    const existing = await this.prisma.giftPaymentMethod.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Método de pago no encontrado');
    }

    const updated = await this.prisma.giftPaymentMethod.update({
      where: { id },
      data: {
        type: dto.type,
        label: dto.label?.trim(),
        currency: dto.currency === undefined ? undefined : dto.currency,
        phoneNumber:
          dto.phoneNumber === undefined
            ? undefined
            : dto.phoneNumber?.trim() || null,
        accountHolder:
          dto.accountHolder === undefined
            ? undefined
            : dto.accountHolder?.trim() || null,
        bankName:
          dto.bankName === undefined ? undefined : dto.bankName?.trim() || null,
        accountNumber:
          dto.accountNumber === undefined
            ? undefined
            : dto.accountNumber?.trim() || null,
        cci: dto.cci === undefined ? undefined : dto.cci?.trim() || null,
        provider: dto.provider === undefined ? undefined : dto.provider,
        instructions:
          dto.instructions === undefined
            ? undefined
            : dto.instructions?.trim() || null,
        sortOrder: dto.sortOrder,
        isActive: dto.isActive,
      },
    });

    const { qrStorageKey, ...safe } = updated;
    return safe;
  }

  async deletePaymentMethod(id: string) {
    const existing = await this.prisma.giftPaymentMethod.findUnique({
      where: { id },
      include: { _count: { select: { contributions: true } } },
    });
    if (!existing) {
      throw new NotFoundException('Método de pago no encontrado');
    }

    if (existing._count.contributions > 0) {
      throw new ConflictException(
        'No se puede eliminar un método que ya tiene aportes registrados. Desactívalo para conservar el historial.',
      );
    }

    await this.prisma.giftPaymentMethod.delete({ where: { id } });
    if (existing.qrStorageKey) {
      await this.storageService.deleteImage(existing.qrStorageKey);
    }

    return { deleted: true, id };
  }

  async reorderPaymentMethods(slug: string, orderedIds: string[]) {
    const event = await this.prisma.event.findUnique({
      where: { slug },
      select: { id: true, giftRegistryId: true },
    });
    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    const registry = await this.ensureRegistryForEvent(
      event.id,
      event.giftRegistryId,
    );

    const existing = await this.prisma.giftPaymentMethod.findMany({
      where: { registryId: registry.id },
      select: { id: true },
    });
    const validSet = new Set(existing.map((m) => m.id));
    const filteredIds = orderedIds.filter((id) => validSet.has(id));

    await this.prisma.$transaction(
      filteredIds.map((id, index) =>
        this.prisma.giftPaymentMethod.update({
          where: { id },
          data: { sortOrder: index },
        }),
      ),
    );

    const updated = await this.prisma.giftPaymentMethod.findMany({
      where: { registryId: registry.id },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });

    return updated.map(({ qrStorageKey, ...safe }) => safe);
  }

  async uploadPaymentMethodQr(id: string, file: Express.Multer.File) {
    const existing = await this.prisma.giftPaymentMethod.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Método de pago no encontrado');
    }

    const uploaded = await this.storageService.uploadImage(
      file,
      `gifts/${existing.registryId}/qr`,
    );

    const updated = await this.prisma.giftPaymentMethod.update({
      where: { id },
      data: {
        qrImageUrl: uploaded.url,
        qrStorageKey: uploaded.storageKey,
      },
      select: { id: true, qrImageUrl: true },
    });

    if (existing.qrStorageKey) {
      await this.storageService.deleteImage(existing.qrStorageKey);
    }

    return updated;
  }

  async deletePaymentMethodQr(id: string) {
    const existing = await this.prisma.giftPaymentMethod.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Método de pago no encontrado');
    }

    if (existing.qrStorageKey) {
      await this.storageService.deleteImage(existing.qrStorageKey);
    }

    return this.prisma.giftPaymentMethod.update({
      where: { id },
      data: { qrImageUrl: null, qrStorageKey: null },
      select: { id: true, qrImageUrl: true },
    });
  }

  async listAdminContributions(
    slug: string,
    filters: {
      status?: ContributionStatus;
      methodType?: PaymentMethodType;
      scope?: 'event' | 'registry';
    },
  ) {
    const event = await this.prisma.event.findUnique({
      where: { slug },
      select: { id: true, giftRegistryId: true },
    });
    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    const registry = await this.ensureRegistryForEvent(
      event.id,
      event.giftRegistryId,
    );

    const baseWhere: Prisma.GiftContributionWhereInput =
      filters.scope === 'event'
        ? { eventId: event.id }
        : { giftItem: { registryId: registry.id } };

    const allForSummary = await this.prisma.giftContribution.findMany({
      where: baseWhere,
      select: {
        status: true,
        amount: true,
        currency: true,
        methodType: true,
        event: { select: { slug: true, type: true } },
      },
    });

    const filteredWhere: Prisma.GiftContributionWhereInput = {
      ...baseWhere,
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.methodType ? { methodType: filters.methodType } : {}),
    };

    const contributions = await this.prisma.giftContribution.findMany({
      where: filteredWhere,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        giftItemId: true,
        methodType: true,
        guestName: true,
        guestEmail: true,
        guestPhone: true,
        message: true,
        amount: true,
        currency: true,
        status: true,
        operationCode: true,
        receiptStorageKey: true,
        reviewedAt: true,
        reviewNotes: true,
        gatewayProvider: true,
        gatewayStatus: true,
        paidAt: true,
        expiresAt: true,
        createdAt: true,
        giftItem: { select: { title: true, isFreeAmount: true } },
        event: { select: { slug: true, title: true, type: true } },
        paymentMethod: { select: { label: true } },
        reviewedBy: { select: { id: true, name: true, email: true } },
      },
    });

    const approvedByCurrency: Record<string, Prisma.Decimal> = {
      PEN: new Prisma.Decimal(0),
      USD: new Prisma.Decimal(0),
    };
    const pendingByCurrency: Record<string, Prisma.Decimal> = {
      PEN: new Prisma.Decimal(0),
      USD: new Prisma.Decimal(0),
    };
    const byEvent: Record<string, number> = {};
    const byMethod: Record<string, number> = {};
    let approvedCount = 0;
    let pendingCount = 0;
    let rejectedCount = 0;

    for (const row of allForSummary) {
      if (row.status === ContributionStatus.APPROVED) {
        approvedCount += 1;
        approvedByCurrency[row.currency] = approvedByCurrency[
          row.currency
        ].plus(row.amount);
        byEvent[row.event.type] = (byEvent[row.event.type] ?? 0) + 1;
        byMethod[row.methodType] = (byMethod[row.methodType] ?? 0) + 1;
      } else if (row.status === ContributionStatus.PENDING_VERIFICATION) {
        pendingCount += 1;
        pendingByCurrency[row.currency] = pendingByCurrency[row.currency].plus(
          row.amount,
        );
      } else if (row.status === ContributionStatus.REJECTED) {
        rejectedCount += 1;
      }
    }

    return {
      summary: {
        totalCount: allForSummary.length,
        approvedCount,
        pendingCount,
        rejectedCount,
        approvedTotals: {
          PEN: approvedByCurrency.PEN.toNumber(),
          USD: approvedByCurrency.USD.toNumber(),
        },
        pendingTotals: {
          PEN: pendingByCurrency.PEN.toNumber(),
          USD: pendingByCurrency.USD.toNumber(),
        },
        byEvent,
        byMethod,
      },
      contributions: contributions.map(({ receiptStorageKey, amount, ...rest }) => ({
        ...rest,
        amount: new Prisma.Decimal(amount).toNumber(),
        hasReceipt: Boolean(receiptStorageKey),
      })),
    };
  }

  async reviewContribution(
    id: string,
    dto: ReviewContributionDto,
    reviewer: JwtPayload,
  ) {
    const existing = await this.prisma.giftContribution.findUnique({
      where: { id },
      include: {
        giftItem: { select: { title: true } },
        event: { select: { title: true, coupleNames: true, googleSheetId: true } },
        paymentMethod: { select: { label: true } },
      },
    });
    if (!existing) {
      throw new NotFoundException('Aporte no encontrado');
    }

    if (
      existing.methodType === PaymentMethodType.CARD_GATEWAY &&
      existing.gatewayPaymentId
    ) {
      throw new ConflictException(
        'Los pagos confirmados por pasarela de tarjeta no deben aprobarse ni rechazarse manualmente.',
      );
    }

    const updated = await this.prisma.giftContribution.update({
      where: { id },
      data: {
        status: dto.status as ContributionStatus,
        reviewedById: reviewer.sub,
        reviewedAt: new Date(),
        reviewNotes: dto.reviewNotes?.trim() || null,
        expiresAt: null,
        paidAt:
          dto.status === 'APPROVED' ? (existing.paidAt ?? new Date()) : null,
      },
      select: {
        id: true,
        status: true,
        reviewedAt: true,
        reviewNotes: true,
        reviewedBy: { select: { id: true, name: true, email: true } },
      },
    });

    if (
      dto.status === 'APPROVED' &&
      existing.status !== ContributionStatus.APPROVED
    ) {
      void this.dispatchGiftNotifications({
        contributionId: existing.id,
        googleSheetId: existing.event.googleSheetId,
        createdAt: existing.createdAt,
        eventTitle: existing.event.title,
        coupleNames: existing.event.coupleNames,
        giftTitle: existing.giftItem.title,
        guestName: existing.guestName,
        guestEmail: existing.guestEmail,
        guestPhone: existing.guestPhone,
        amount: new Prisma.Decimal(existing.amount).toNumber(),
        currency: existing.currency,
        methodLabel: existing.paymentMethod?.label || existing.methodType,
        status: ContributionStatus.APPROVED,
        operationCode: existing.operationCode,
        message: existing.message,
        hasReceipt: Boolean(existing.receiptStorageKey),
        notifyCouple: false,
        sendThankYouToGuest: true,
        syncSheet: !existing.sheetSynced,
      });
    }

    return updated;
  }

  async exportContributionsCsv(
    slug: string,
    filters: {
      status?: ContributionStatus;
      methodType?: PaymentMethodType;
      scope?: 'event' | 'registry';
    },
  ): Promise<{ csv: string; filename: string }> {
    const { contributions } = await this.listAdminContributions(slug, filters);
    const header = [
      'Fecha',
      'Evento',
      'Regalo',
      'Invitado',
      'Teléfono',
      'Correo',
      'Método',
      'Monto',
      'Moneda',
      'Estado',
      'N° Operación',
      'Comprobante',
      'Revisado por',
      'Notas revisión',
      'Dedicatoria',
    ];

    const rows = contributions.map((c) => [
      new Date(c.createdAt).toISOString(),
      c.event.type === 'CIVIL' ? 'Boda Civil' : 'Boda Religiosa',
      c.giftItem.title,
      c.guestName,
      c.guestPhone ?? '',
      c.guestEmail ?? '',
      c.paymentMethod?.label || c.methodType,
      c.amount.toFixed(2),
      c.currency,
      formatStatusLabel(c.status),
      c.operationCode ?? '',
      c.hasReceipt ? 'Sí' : 'No',
      c.reviewedBy?.name ?? '',
      c.reviewNotes ?? '',
      c.message ?? '',
    ]);

    const csvBody = [header, ...rows]
      .map((cols) => cols.map(escapeCsvCell).join(','))
      .join('\r\n');

    return {
      csv: `\uFEFF${csvBody}`,
      filename: `aportes-regalos-${slug}.csv`,
    };
  }

  async getContributionReceipt(id: string) {
    const existing = await this.prisma.giftContribution.findUnique({
      where: { id },
      select: { id: true, receiptStorageKey: true },
    });
    if (!existing || !existing.receiptStorageKey) {
      throw new NotFoundException('Comprobante no encontrado');
    }

    return this.storageService.readPrivateFile(existing.receiptStorageKey);
  }

  async deleteContribution(id: string) {
    const existing = await this.prisma.giftContribution.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        gatewayPaymentId: true,
        receiptStorageKey: true,
      },
    });
    if (!existing) {
      throw new NotFoundException('Aporte no encontrado');
    }

    if (
      existing.gatewayPaymentId &&
      existing.status === ContributionStatus.APPROVED
    ) {
      throw new ConflictException(
        'Por seguridad contable, no se puede eliminar un pago real ya confirmado por Mercado Pago.',
      );
    }

    await this.prisma.giftContribution.delete({ where: { id } });
    if (existing.receiptStorageKey) {
      await this.storageService.deletePrivateFile(existing.receiptStorageKey);
    }

    return { deleted: true, id };
  }

  private static readonly GIFT_IMPORT_COLUMNS: TemplateColumn[] = [
    { header: 'Titulo', key: 'title', width: 32 },
    { header: 'Descripcion', key: 'description', width: 36 },
    { header: 'Categoria', key: 'category', width: 20 },
    { header: 'Precio', key: 'price', width: 14 },
    { header: 'Moneda', key: 'currency', width: 12 },
    { header: 'Visibilidad', key: 'visibleIn', width: 16 },
    { header: 'Aportes parciales', key: 'allowPartial', width: 18 },
    { header: 'Aporte minimo', key: 'minContribution', width: 16 },
    { header: 'Permitir excedente', key: 'allowOverfund', width: 18 },
    { header: 'Aporte libre', key: 'isFreeAmount', width: 14 },
  ];

  async getGiftsImportTemplate(format: 'xlsx' | 'csv' = 'xlsx') {
    const exampleRows = [
      {
        title: 'Juego de Ollas Tramontina',
        description: 'Acero inoxidable 5 piezas',
        category: 'Cocina',
        price: 350,
        currency: 'PEN',
        visibleIn: 'ALL',
        allowPartial: 'SI',
        minContribution: 50,
        allowOverfund: 'NO',
        isFreeAmount: 'NO',
      },
      {
        title: 'Lluvia de sobres',
        description: 'Aporte libre para nuestra luna de miel',
        category: 'Luna de miel',
        price: 0,
        currency: 'PEN',
        visibleIn: 'ALL',
        allowPartial: 'SI',
        minContribution: 20,
        allowOverfund: 'SI',
        isFreeAmount: 'SI',
      },
    ];

    if (format === 'csv') {
      return {
        buffer: Buffer.from(
          buildTemplateCsv(GiftsService.GIFT_IMPORT_COLUMNS, exampleRows),
          'utf-8',
        ),
        mimeType: 'text/csv; charset=utf-8',
        filename: 'plantilla-regalos.csv',
      };
    }

    const buffer = await buildTemplateXlsx(
      'Regalos',
      GiftsService.GIFT_IMPORT_COLUMNS,
      exampleRows,
    );
    return {
      buffer,
      mimeType:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      filename: 'plantilla-regalos.xlsx',
    };
  }

  private parseVisibility(raw: string): GiftVisibility | null {
    if (!raw.trim()) return GiftVisibility.ALL;
    const key = normalizeTextKey(raw);
    if (['all', 'ambas', 'ambos', 'todos', 'civil y religiosa'].includes(key)) {
      return GiftVisibility.ALL;
    }
    if (['civil', 'solo civil'].includes(key)) {
      return GiftVisibility.CIVIL;
    }
    if (['religious', 'religiosa', 'solo religiosa'].includes(key)) {
      return GiftVisibility.RELIGIOUS;
    }
    return null;
  }

  private parseCurrency(
    raw: string,
    defaultCurrency: CurrencyCode,
  ): CurrencyCode | null {
    if (!raw.trim()) return defaultCurrency;
    const upper = raw.trim().toUpperCase();
    if (upper === 'PEN' || upper === 'S/' || upper === 'SOLES') {
      return CurrencyCode.PEN;
    }
    if (upper === 'USD' || upper === '$' || upper === 'DOLARES' || upper === 'DÓLARES') {
      return CurrencyCode.USD;
    }
    return null;
  }

  private parseDecimalInput(raw: string): string | null {
    const cleaned = raw.trim().replace(/,/g, '.').replace(/[^\d.]/g, '');
    if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
    return cleaned;
  }

  private async evaluateGiftImportRows(
    registryId: string,
    defaultCurrency: CurrencyCode,
    file: Express.Multer.File,
  ) {
    const rawRows = await parseSpreadsheetFile(file);
    const existingItems = await this.prisma.giftItem.findMany({
      where: { registryId },
      select: { title: true },
    });

    const existingTitles = new Set(
      existingItems.map((i) => normalizeTextKey(i.title)),
    );
    const seenTitles = new Set<string>();

    const rows: BulkImportRowResult<{
      title: string;
      description: string | null;
      category: string | null;
      price: string;
      currency: CurrencyCode;
      visibleIn: GiftVisibility;
      allowPartial: boolean;
      minContribution: string | null;
      allowOverfund: boolean;
      isFreeAmount: boolean;
    }>[] = [];

    for (const raw of rawRows) {
      const title = pickFirstValue(raw.values, [
        'titulo',
        'title',
        'nombre',
        'regalo',
      ]).trim();
      const description =
        pickFirstValue(raw.values, ['descripcion', 'description', 'detalle']).trim() ||
        null;
      const category =
        pickFirstValue(raw.values, ['categoria', 'category']).trim() || null;
      const priceRaw = pickFirstValue(raw.values, [
        'precio',
        'price',
        'monto',
        'meta',
      ]).trim();
      const currencyRaw = pickFirstValue(raw.values, [
        'moneda',
        'currency',
      ]).trim();
      const visibilityRaw = pickFirstValue(raw.values, [
        'visibilidad',
        'visible_in',
        'visiblein',
        'evento',
      ]).trim();
      const allowPartialRaw = pickFirstValue(raw.values, [
        'aportes_parciales',
        'allow_partial',
        'allowpartial',
        'parcial',
      ]).trim();
      const minContributionRaw = pickFirstValue(raw.values, [
        'aporte_minimo',
        'min_contribution',
        'mincontribution',
        'minimo',
      ]).trim();
      const allowOverfundRaw = pickFirstValue(raw.values, [
        'permitir_excedente',
        'allow_overfund',
        'allowoverfund',
        'excedente',
      ]).trim();
      const isFreeAmountRaw = pickFirstValue(raw.values, [
        'aporte_libre',
        'is_free_amount',
        'isfreeamount',
        'lluvia_de_sobres',
      ]).trim();

      const errors: string[] = [];

      if (!title) errors.push('El título es obligatorio');
      else if (title.length > 140) errors.push('El título excede 140 caracteres');

      if (description && description.length > 600) {
        errors.push('La descripción excede 600 caracteres');
      }
      if (category && category.length > 60) {
        errors.push('La categoría excede 60 caracteres');
      }

      const isFreeAmount = parseBooleanFlag(isFreeAmountRaw, false);
      if (isFreeAmount === null) {
        errors.push('Aporte libre debe ser SI o NO');
      }

      const currency = this.parseCurrency(currencyRaw, defaultCurrency);
      if (!currency) {
        errors.push('Moneda inválida (usa PEN o USD)');
      }

      const visibleIn = this.parseVisibility(visibilityRaw);
      if (!visibleIn) {
        errors.push('Visibilidad inválida (usa ALL, CIVIL o RELIGIOUS)');
      }

      const allowPartial = parseBooleanFlag(allowPartialRaw, true);
      if (allowPartial === null) {
        errors.push('Aportes parciales debe ser SI o NO');
      }

      const allowOverfund = parseBooleanFlag(allowOverfundRaw, false);
      if (allowOverfund === null) {
        errors.push('Permitir excedente debe ser SI o NO');
      }

      let price = '0';
      if (isFreeAmount === true) {
        price = '0';
      } else {
        const parsedPrice = priceRaw ? this.parseDecimalInput(priceRaw) : null;
        if (!parsedPrice || Number(parsedPrice) <= 0) {
          errors.push('El precio debe ser un número mayor a 0');
        } else {
          price = parsedPrice;
        }
      }

      let minContribution: string | null = null;
      if (minContributionRaw) {
        const parsedMin = this.parseDecimalInput(minContributionRaw);
        if (!parsedMin) {
          errors.push('Aporte mínimo inválido');
        } else {
          minContribution = parsedMin;
        }
      }

      const data = {
        title,
        description,
        category,
        price,
        currency: currency ?? defaultCurrency,
        visibleIn: visibleIn ?? GiftVisibility.ALL,
        allowPartial: isFreeAmount ? true : (allowPartial ?? true),
        minContribution,
        allowOverfund: isFreeAmount ? true : (allowOverfund ?? false),
        isFreeAmount: isFreeAmount ?? false,
      };

      if (errors.length > 0) {
        rows.push({
          rowNumber: raw.rowNumber,
          status: 'error',
          message: errors.join('. '),
          data,
        });
        continue;
      }

      const titleKey = normalizeTextKey(title);
      if (existingTitles.has(titleKey) || seenTitles.has(titleKey)) {
        rows.push({
          rowNumber: raw.rowNumber,
          status: 'duplicate',
          message: 'Ya existe un regalo con ese título',
          data,
        });
        continue;
      }

      seenTitles.add(titleKey);
      rows.push({ rowNumber: raw.rowNumber, status: 'new', data });
    }

    const summary: BulkImportSummary = {
      total: rows.length,
      newCount: rows.filter((r) => r.status === 'new').length,
      duplicateCount: rows.filter((r) => r.status === 'duplicate').length,
      errorCount: rows.filter((r) => r.status === 'error').length,
    };

    return { summary, rows };
  }

  async previewGiftsImport(slug: string, file: Express.Multer.File) {
    const event = await this.prisma.event.findUnique({
      where: { slug },
      select: { id: true, giftRegistryId: true },
    });
    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    const registry = await this.ensureRegistryForEvent(
      event.id,
      event.giftRegistryId,
    );
    return this.evaluateGiftImportRows(
      registry.id,
      registry.defaultCurrency,
      file,
    );
  }

  async commitGiftsImport(slug: string, file: Express.Multer.File) {
    const event = await this.prisma.event.findUnique({
      where: { slug },
      select: { id: true, giftRegistryId: true },
    });
    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    const registry = await this.ensureRegistryForEvent(
      event.id,
      event.giftRegistryId,
    );
    const preview = await this.evaluateGiftImportRows(
      registry.id,
      registry.defaultCurrency,
      file,
    );
    const toCreate = preview.rows.filter((r) => r.status === 'new');

    if (toCreate.length === 0) {
      return {
        importedCount: 0,
        skippedDuplicates: preview.summary.duplicateCount,
        errorCount: preview.summary.errorCount,
        summary: preview.summary,
      };
    }

    const baseOrder = await this.prisma.giftItem.count({
      where: { registryId: registry.id },
    });

    await this.prisma.$transaction(async (tx) => {
      await tx.giftItem.createMany({
        data: toCreate.map((row, idx) => ({
          registryId: registry.id,
          title: row.data.title,
          description: row.data.description,
          category: row.data.category,
          price: new Prisma.Decimal(row.data.price),
          currency: row.data.currency,
          visibleIn: row.data.visibleIn,
          allowPartial: row.data.allowPartial,
          minContribution: row.data.minContribution
            ? new Prisma.Decimal(row.data.minContribution)
            : null,
          allowOverfund: row.data.allowOverfund,
          isFreeAmount: row.data.isFreeAmount,
          sortOrder: baseOrder + idx,
          isActive: true,
        })),
      });
    });

    return {
      importedCount: toCreate.length,
      skippedDuplicates: preview.summary.duplicateCount,
      errorCount: preview.summary.errorCount,
      summary: preview.summary,
    };
  }
}

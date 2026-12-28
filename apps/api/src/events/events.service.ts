import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, RsvpStatus } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import {
  buildTemplateCsv,
  buildTemplateXlsx,
  normalizePhoneDigits,
  normalizeTextKey,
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
import { CreateRsvpDto } from './dto/create-rsvp.dto';
import {
  CreateGuestGroupDto,
  UpdateGuestGroupDto,
} from './dto/guest-group.dto';
import { UpdateEventDto } from './dto/update-event.dto';

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly googleSheetsService: GoogleSheetsService,
    private readonly mailService: MailService,
    private readonly storageService: StorageService,
  ) {}

  async getPublicEventBySlug(slug: string) {
    const event = await this.prisma.event.findFirst({
      where: { slug, isActive: true },
      select: {
        slug: true,
        type: true,
        title: true,
        coupleNames: true,
        welcomeMessage: true,
        storyText: true,
        giftInfo: true,
        eventDate: true,
        venueName: true,
        venueAddress: true,
        mapUrl: true,
        dressCode: true,
        dressCodeNote: true,
        quoteText: true,
        quoteAuthor: true,
        coverImageUrl: true,
        venueImageUrl: true,
        hasSeparateReception: true,
        receptionDate: true,
        receptionVenueName: true,
        receptionVenueAddress: true,
        receptionMapUrl: true,
        receptionImageUrl: true,
        backgroundMusicUrl: true,
        backgroundMusicTitle: true,
        showMusicTitle: true,
        themePreset: true,
        requiresToken: true,
        photos: {
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          select: {
            id: true,
            url: true,
            caption: true,
          },
        },
        honorees: {
          orderBy: [{ role: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
          select: {
            id: true,
            role: true,
            fullName: true,
            label: true,
            sortOrder: true,
          },
        },
      },
    });

    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    return event;
  }

  async listAdminEvents() {
    return this.prisma.event.findMany({
      orderBy: { eventDate: 'asc' },
      select: {
        id: true,
        slug: true,
        type: true,
        title: true,
        coupleNames: true,
        eventDate: true,
        isActive: true,
        _count: {
          select: {
            responses: true,
            photos: true,
            guestGroups: true,
          },
        },
      },
    });
  }

  async getAdminEventBySlug(slug: string) {
    const event = await this.prisma.event.findUnique({
      where: { slug },
      include: {
        photos: {
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          select: {
            id: true,
            url: true,
            caption: true,
            sortOrder: true,
            createdAt: true,
          },
        },
        honorees: {
          orderBy: [{ role: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
          select: {
            id: true,
            role: true,
            fullName: true,
            label: true,
            sortOrder: true,
          },
        },
      },
    });

    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    return event;
  }

  async updateEvent(slug: string, dto: UpdateEventDto) {
    const existing = await this.prisma.event.findUnique({ where: { slug } });
    if (!existing) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.honorees !== undefined) {
        await tx.eventHonoree.deleteMany({
          where: { eventId: existing.id },
        });

        const counters = new Map<string, number>();
        const cleanHonorees = dto.honorees
          .map((item) => ({
            role: item.role,
            fullName: item.fullName.trim(),
            label: item.label?.trim() || null,
          }))
          .filter((item) => item.fullName.length > 0)
          .map((item) => {
            const sortOrder = counters.get(item.role) ?? 0;
            counters.set(item.role, sortOrder + 1);
            return {
              eventId: existing.id,
              role: item.role,
              fullName: item.fullName,
              label: item.label,
              sortOrder,
            };
          });

        if (cleanHonorees.length > 0) {
          await tx.eventHonoree.createMany({ data: cleanHonorees });
        }
      }

      return tx.event.update({
        where: { slug },
        data: {
          title: dto.title?.trim(),
          coupleNames: dto.coupleNames?.trim(),
          welcomeMessage:
            dto.welcomeMessage === undefined
              ? undefined
              : dto.welcomeMessage?.trim() || null,
          storyText:
            dto.storyText === undefined
              ? undefined
              : dto.storyText?.trim() || null,
          giftInfo:
            dto.giftInfo === undefined
              ? undefined
              : dto.giftInfo?.trim() || null,
          eventDate: dto.eventDate ? new Date(dto.eventDate) : undefined,
          venueName: dto.venueName?.trim(),
          venueAddress: dto.venueAddress?.trim(),
          mapUrl:
            dto.mapUrl === undefined ? undefined : dto.mapUrl?.trim() || null,
          dressCode:
            dto.dressCode === undefined
              ? undefined
              : dto.dressCode?.trim() || null,
          dressCodeNote:
            dto.dressCodeNote === undefined
              ? undefined
              : dto.dressCodeNote?.trim() || null,
          quoteText:
            dto.quoteText === undefined
              ? undefined
              : dto.quoteText?.trim() || null,
          quoteAuthor:
            dto.quoteAuthor === undefined
              ? undefined
              : dto.quoteAuthor?.trim() || null,
          hasSeparateReception: dto.hasSeparateReception,
          receptionDate:
            dto.receptionDate === undefined
              ? undefined
              : dto.receptionDate
                ? new Date(dto.receptionDate)
                : null,
          receptionVenueName:
            dto.receptionVenueName === undefined
              ? undefined
              : dto.receptionVenueName?.trim() || null,
          receptionVenueAddress:
            dto.receptionVenueAddress === undefined
              ? undefined
              : dto.receptionVenueAddress?.trim() || null,
          receptionMapUrl:
            dto.receptionMapUrl === undefined
              ? undefined
              : dto.receptionMapUrl?.trim() || null,
          themePreset: dto.themePreset,
          whatsappNumber:
            dto.whatsappNumber === undefined
              ? undefined
              : dto.whatsappNumber?.trim() || null,
          googleSheetId:
            dto.googleSheetId === undefined
              ? undefined
              : dto.googleSheetId?.trim() || null,
          backgroundMusicTitle:
            dto.backgroundMusicTitle === undefined
              ? undefined
              : dto.backgroundMusicTitle?.trim() || null,
          showMusicTitle: dto.showMusicTitle,
          requiresToken: dto.requiresToken,
          isActive: dto.isActive,
        },
        include: {
          photos: {
            orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
            select: {
              id: true,
              url: true,
              caption: true,
              sortOrder: true,
              createdAt: true,
            },
          },
          honorees: {
            orderBy: [
              { role: 'asc' },
              { sortOrder: 'asc' },
              { createdAt: 'asc' },
            ],
            select: {
              id: true,
              role: true,
              fullName: true,
              label: true,
              sortOrder: true,
            },
          },
        },
      });
    });
  }

  async uploadCoverImage(slug: string, file: Express.Multer.File) {
    const event = await this.prisma.event.findUnique({ where: { slug } });
    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    const uploaded = await this.storageService.uploadImage(
      file,
      `events/${slug}`,
    );

    const updated = await this.prisma.event.update({
      where: { slug },
      data: {
        coverImageUrl: uploaded.url,
        coverStorageKey: uploaded.storageKey,
      },
      select: {
        slug: true,
        coverImageUrl: true,
      },
    });

    if (event.coverStorageKey) {
      await this.storageService.deleteImage(event.coverStorageKey);
    }

    return updated;
  }

  async deleteCoverImage(slug: string) {
    const event = await this.prisma.event.findUnique({ where: { slug } });
    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    if (event.coverStorageKey) {
      await this.storageService.deleteImage(event.coverStorageKey);
    }

    return this.prisma.event.update({
      where: { slug },
      data: {
        coverImageUrl: null,
        coverStorageKey: null,
      },
      select: {
        slug: true,
        coverImageUrl: true,
      },
    });
  }

  async uploadVenueImage(slug: string, file: Express.Multer.File) {
    const event = await this.prisma.event.findUnique({ where: { slug } });
    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    const uploaded = await this.storageService.uploadImage(
      file,
      `events/${slug}/venue`,
    );

    const updated = await this.prisma.event.update({
      where: { slug },
      data: {
        venueImageUrl: uploaded.url,
        venueStorageKey: uploaded.storageKey,
      },
      select: {
        slug: true,
        venueImageUrl: true,
      },
    });

    if (event.venueStorageKey) {
      await this.storageService.deleteImage(event.venueStorageKey);
    }

    return updated;
  }

  async deleteVenueImage(slug: string) {
    const event = await this.prisma.event.findUnique({ where: { slug } });
    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    if (event.venueStorageKey) {
      await this.storageService.deleteImage(event.venueStorageKey);
    }

    return this.prisma.event.update({
      where: { slug },
      data: {
        venueImageUrl: null,
        venueStorageKey: null,
      },
      select: {
        slug: true,
        venueImageUrl: true,
      },
    });
  }

  async uploadReceptionImage(slug: string, file: Express.Multer.File) {
    const event = await this.prisma.event.findUnique({ where: { slug } });
    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    const uploaded = await this.storageService.uploadImage(
      file,
      `events/${slug}/reception`,
    );

    const updated = await this.prisma.event.update({
      where: { slug },
      data: {
        receptionImageUrl: uploaded.url,
        receptionStorageKey: uploaded.storageKey,
      },
      select: {
        slug: true,
        receptionImageUrl: true,
      },
    });

    if (event.receptionStorageKey) {
      await this.storageService.deleteImage(event.receptionStorageKey);
    }

    return updated;
  }

  async deleteReceptionImage(slug: string) {
    const event = await this.prisma.event.findUnique({ where: { slug } });
    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    if (event.receptionStorageKey) {
      await this.storageService.deleteImage(event.receptionStorageKey);
    }

    return this.prisma.event.update({
      where: { slug },
      data: {
        receptionImageUrl: null,
        receptionStorageKey: null,
      },
      select: {
        slug: true,
        receptionImageUrl: true,
      },
    });
  }

  async uploadBackgroundMusic(
    slug: string,
    file: Express.Multer.File,
    title?: string,
  ) {
    const event = await this.prisma.event.findUnique({ where: { slug } });
    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    const uploaded = await this.storageService.uploadAudio(
      file,
      `events/${slug}/audio`,
    );

    const cleanTitle =
      title?.trim() ||
      file.originalname.replace(/\.[^/.]+$/, '').slice(0, 120) ||
      null;

    const updated = await this.prisma.event.update({
      where: { slug },
      data: {
        backgroundMusicUrl: uploaded.url,
        backgroundMusicStorageKey: uploaded.storageKey,
        backgroundMusicTitle: cleanTitle,
      },
      select: {
        slug: true,
        backgroundMusicUrl: true,
        backgroundMusicTitle: true,
      },
    });

    if (event.backgroundMusicStorageKey) {
      await this.storageService.deleteImage(event.backgroundMusicStorageKey);
    }

    return updated;
  }

  async deleteBackgroundMusic(slug: string) {
    const event = await this.prisma.event.findUnique({ where: { slug } });
    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    if (event.backgroundMusicStorageKey) {
      await this.storageService.deleteImage(event.backgroundMusicStorageKey);
    }

    return this.prisma.event.update({
      where: { slug },
      data: {
        backgroundMusicUrl: null,
        backgroundMusicStorageKey: null,
        backgroundMusicTitle: null,
      },
      select: {
        slug: true,
        backgroundMusicUrl: true,
        backgroundMusicTitle: true,
      },
    });
  }

  async addGalleryPhoto(
    slug: string,
    file: Express.Multer.File,
    caption?: string,
  ) {
    const event = await this.prisma.event.findUnique({
      where: { slug },
      include: { _count: { select: { photos: true } } },
    });
    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    const uploaded = await this.storageService.uploadImage(
      file,
      `events/${slug}/gallery`,
    );

    return this.prisma.eventPhoto.create({
      data: {
        eventId: event.id,
        url: uploaded.url,
        storageKey: uploaded.storageKey,
        caption: caption?.trim() || null,
        sortOrder: event._count.photos,
      },
      select: {
        id: true,
        url: true,
        caption: true,
        sortOrder: true,
        createdAt: true,
      },
    });
  }

  async deleteGalleryPhoto(photoId: string) {
    const photo = await this.prisma.eventPhoto.findUnique({
      where: { id: photoId },
    });
    if (!photo) {
      throw new NotFoundException('Foto no encontrada');
    }

    await this.prisma.eventPhoto.delete({ where: { id: photoId } });
    await this.storageService.deleteImage(photo.storageKey);

    return { deleted: true, id: photoId };
  }

  async listEventRsvps(slug: string) {
    const event = await this.prisma.event.findUnique({
      where: { slug },
      select: { id: true, slug: true, title: true },
    });
    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    const responses = await this.prisma.rsvpResponse.findMany({
      where: { eventId: event.id },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        fullName: true,
        phone: true,
        email: true,
        status: true,
        guestCount: true,
        companionNames: true,
        dietaryNotes: true,
        messageToCouple: true,
        sheetSynced: true,
        sheetSyncError: true,
        createdAt: true,
        guestGroup: {
          select: {
            id: true,
            groupName: true,
          },
        },
      },
    });

    const confirmedResponses = responses.filter(
      (r) => r.status === RsvpStatus.CONFIRMED,
    );
    const declinedResponses = responses.filter(
      (r) => r.status === RsvpStatus.DECLINED,
    );
    const totalConfirmedGuests = confirmedResponses.reduce(
      (sum, r) => sum + r.guestCount,
      0,
    );

    return {
      summary: {
        totalResponses: responses.length,
        confirmedResponses: confirmedResponses.length,
        declinedResponses: declinedResponses.length,
        totalConfirmedGuests,
      },
      responses,
    };
  }

  async createRsvp(slug: string, dto: CreateRsvpDto) {
    const event = await this.prisma.event.findFirst({
      where: { slug, isActive: true },
      select: {
        id: true,
        slug: true,
        title: true,
        coupleNames: true,
        eventDate: true,
        venueName: true,
        venueAddress: true,
        whatsappNumber: true,
        googleSheetId: true,
        requiresToken: true,
      },
    });

    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    let guestGroup: {
      id: string;
      groupName: string;
      maxGuests: number;
    } | null = null;

    const cleanToken = dto.inviteToken?.trim();
    if (cleanToken) {
      const foundGroup = await this.prisma.guestGroup.findUnique({
        where: { inviteToken: cleanToken },
        select: {
          id: true,
          eventId: true,
          groupName: true,
          maxGuests: true,
          responses: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { id: true, fullName: true },
          },
        },
      });

      if (!foundGroup || foundGroup.eventId !== event.id) {
        throw new NotFoundException('El enlace personal no es válido.');
      }

      if (foundGroup.responses.length > 0) {
        throw new ConflictException(
          `Ya registramos una respuesta para "${foundGroup.groupName}". Si necesitas modificar algún dato, avísanos por WhatsApp.`,
        );
      }

      guestGroup = {
        id: foundGroup.id,
        groupName: foundGroup.groupName,
        maxGuests: foundGroup.maxGuests,
      };
    } else if (event.requiresToken) {
      throw new ForbiddenException(
        'Esta invitación requiere abrir tu enlace personal enviado por los novios.',
      );
    }

    const fullName = dto.fullName.trim();
    const phone = dto.phone?.trim() || null;
    const email = dto.email?.trim().toLowerCase() || null;

    if (!guestGroup) {
      const duplicateChecks: Prisma.RsvpResponseWhereInput[] = [
        { fullName: { equals: fullName, mode: 'insensitive' } },
      ];
      if (email) {
        duplicateChecks.push({ email: { equals: email, mode: 'insensitive' } });
      }
      if (phone && phone.replace(/\D/g, '').length >= 6) {
        duplicateChecks.push({ phone });
      }

      const existingRsvp = await this.prisma.rsvpResponse.findFirst({
        where: {
          eventId: event.id,
          OR: duplicateChecks,
        },
        select: { id: true, fullName: true },
      });

      if (existingRsvp) {
        throw new ConflictException(
          `Ya registramos una respuesta para "${existingRsvp.fullName}". Si necesitas modificar tu asistencia o cantidad de personas, avísanos por WhatsApp.`,
        );
      }
    }

    const guestCount =
      dto.status === RsvpStatus.CONFIRMED ? (dto.guestCount ?? 1) : 0;

    if (
      guestGroup &&
      dto.status === RsvpStatus.CONFIRMED &&
      guestCount > guestGroup.maxGuests
    ) {
      throw new BadRequestException(
        `Tu invitación tiene un cupo máximo de ${guestGroup.maxGuests} ${guestGroup.maxGuests === 1 ? 'persona' : 'personas'}.`,
      );
    }

    const rsvp = await this.prisma.rsvpResponse.create({
      data: {
        eventId: event.id,
        guestGroupId: guestGroup?.id ?? null,
        fullName,
        phone,
        email,
        status: dto.status,
        guestCount,
        companionNames: dto.companionNames?.trim() || null,
        dietaryNotes: dto.dietaryNotes?.trim() || null,
        messageToCouple: dto.messageToCouple?.trim() || null,
      },
      select: {
        id: true,
        fullName: true,
        phone: true,
        email: true,
        status: true,
        guestCount: true,
        companionNames: true,
        dietaryNotes: true,
        messageToCouple: true,
        createdAt: true,
      },
    });

    void this.dispatchPostRsvpNotifications({
      event,
      rsvp,
    });

    const whatsappUrl = this.buildWhatsappUrl({
      whatsappNumber: event.whatsappNumber,
      coupleNames: event.coupleNames,
      eventTitle: event.title,
      fullName: rsvp.fullName,
      status: rsvp.status,
      guestCount: rsvp.guestCount,
    });

    return {
      id: rsvp.id,
      fullName: rsvp.fullName,
      status: rsvp.status,
      guestCount: rsvp.guestCount,
      createdAt: rsvp.createdAt,
      eventSlug: event.slug,
      whatsappUrl,
    };
  }

  private async dispatchPostRsvpNotifications(params: {
    event: {
      title: string;
      coupleNames: string;
      eventDate: Date;
      venueName: string;
      venueAddress: string;
      googleSheetId: string | null;
    };
    rsvp: {
      id: string;
      fullName: string;
      phone: string | null;
      email: string | null;
      status: RsvpStatus;
      guestCount: number;
      companionNames: string | null;
      dietaryNotes: string | null;
      messageToCouple: string | null;
      createdAt: Date;
    };
  }): Promise<void> {
    const { event, rsvp } = params;

    try {
      const emailPayload = {
        eventTitle: event.title,
        coupleNames: event.coupleNames,
        eventDate: event.eventDate,
        venueName: event.venueName,
        venueAddress: event.venueAddress,
        fullName: rsvp.fullName,
        status: rsvp.status,
        guestCount: rsvp.guestCount,
        phone: rsvp.phone,
        email: rsvp.email,
        companionNames: rsvp.companionNames,
        dietaryNotes: rsvp.dietaryNotes,
        messageToCouple: rsvp.messageToCouple,
      };

      const [sheetResult] = await Promise.all([
        this.googleSheetsService.appendRsvpRow({
          googleSheetId: event.googleSheetId,
          createdAt: rsvp.createdAt,
          fullName: rsvp.fullName,
          status: rsvp.status,
          guestCount: rsvp.guestCount,
          phone: rsvp.phone,
          email: rsvp.email,
          companionNames: rsvp.companionNames,
          dietaryNotes: rsvp.dietaryNotes,
          messageToCouple: rsvp.messageToCouple,
        }),
        this.mailService.sendRsvpNotification(emailPayload),
        this.mailService.sendGuestConfirmation(emailPayload),
      ]);

      if (sheetResult.synced || sheetResult.error) {
        await this.prisma.rsvpResponse.update({
          where: { id: rsvp.id },
          data: {
            sheetSynced: sheetResult.synced,
            sheetSyncError: sheetResult.error ?? null,
          },
        });
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Error post-RSVP';
      this.logger.error(
        `Error inesperado en notificaciones post-RSVP (${rsvp.id}): ${message}`,
      );
    }
  }

  private buildWhatsappUrl(params: {
    whatsappNumber: string | null;
    coupleNames: string;
    eventTitle: string;
    fullName: string;
    status: RsvpStatus;
    guestCount: number;
  }): string | null {
    const digits = params.whatsappNumber?.replace(/\D/g, '');
    if (!digits) {
      return null;
    }

    const text =
      params.status === RsvpStatus.CONFIRMED
        ? `¡Hola ${params.coupleNames}! Soy ${params.fullName}, confirmo mi asistencia a ${params.eventTitle} (${params.guestCount} ${params.guestCount === 1 ? 'persona' : 'personas'}).`
        : `¡Hola ${params.coupleNames}! Soy ${params.fullName}, lamentablemente no podré acompañarlos en ${params.eventTitle}, pero les envío mis mejores deseos.`;

    return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
  }

  // ==========================================================
  // Invitaciones Personalizadas (GuestGroup — Slice 7A)
  // ==========================================================

  private generateInviteToken(): string {
    return randomBytes(6).toString('base64url');
  }

  async getPublicInviteByToken(token: string) {
    const cleanToken = token.trim();
    const group = await this.prisma.guestGroup.findUnique({
      where: { inviteToken: cleanToken },
      select: {
        id: true,
        inviteToken: true,
        groupName: true,
        maxGuests: true,
        tableNumber: true,
        event: {
          select: {
            slug: true,
            type: true,
            title: true,
            coupleNames: true,
            welcomeMessage: true,
            storyText: true,
            giftInfo: true,
            eventDate: true,
            venueName: true,
            venueAddress: true,
            mapUrl: true,
            dressCode: true,
            dressCodeNote: true,
            quoteText: true,
            quoteAuthor: true,
            coverImageUrl: true,
            venueImageUrl: true,
            hasSeparateReception: true,
            receptionDate: true,
            receptionVenueName: true,
            receptionVenueAddress: true,
            receptionMapUrl: true,
            receptionImageUrl: true,
            backgroundMusicUrl: true,
            backgroundMusicTitle: true,
            showMusicTitle: true,
            themePreset: true,
            requiresToken: true,
            isActive: true,
            photos: {
              orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
              select: { id: true, url: true, caption: true },
            },
            honorees: {
              orderBy: [
                { role: 'asc' },
                { sortOrder: 'asc' },
                { createdAt: 'asc' },
              ],
              select: {
                id: true,
                role: true,
                fullName: true,
                label: true,
                sortOrder: true,
              },
            },
          },
        },
        responses: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: {
            id: true,
            fullName: true,
            status: true,
            guestCount: true,
            createdAt: true,
          },
        },
      },
    });

    if (!group || !group.event.isActive) {
      throw new NotFoundException('Invitación personalizada no encontrada.');
    }

    const { isActive: _isActive, ...publicEvent } = group.event;
    const latestRsvp = group.responses[0] ?? null;

    return {
      event: publicEvent,
      guestGroup: {
        id: group.id,
        inviteToken: group.inviteToken,
        groupName: group.groupName,
        maxGuests: group.maxGuests,
        tableNumber: group.tableNumber,
        alreadyResponded: Boolean(latestRsvp),
        existingRsvp: latestRsvp,
      },
    };
  }

  async listGuestGroups(slug: string) {
    const event = await this.prisma.event.findUnique({
      where: { slug },
      select: {
        id: true,
        slug: true,
        title: true,
        coupleNames: true,
        requiresToken: true,
      },
    });
    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    const groups = await this.prisma.guestGroup.findMany({
      where: { eventId: event.id },
      orderBy: { createdAt: 'desc' },
      include: {
        responses: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: {
            id: true,
            fullName: true,
            status: true,
            guestCount: true,
            createdAt: true,
          },
        },
      },
    });

    const mapped = groups.map((g) => {
      const latestRsvp = g.responses[0] ?? null;
      return {
        id: g.id,
        inviteToken: g.inviteToken,
        invitePath: `/i/${g.inviteToken}`,
        groupName: g.groupName,
        phone: g.phone,
        maxGuests: g.maxGuests,
        tableNumber: g.tableNumber,
        createdAt: g.createdAt,
        latestRsvp,
      };
    });

    const confirmedGroups = mapped.filter(
      (g) => g.latestRsvp?.status === RsvpStatus.CONFIRMED,
    );
    const declinedGroups = mapped.filter(
      (g) => g.latestRsvp?.status === RsvpStatus.DECLINED,
    );
    const pendingGroups = mapped.filter((g) => !g.latestRsvp);

    return {
      event: {
        slug: event.slug,
        title: event.title,
        coupleNames: event.coupleNames,
        requiresToken: event.requiresToken,
      },
      summary: {
        totalGroups: mapped.length,
        confirmedGroups: confirmedGroups.length,
        declinedGroups: declinedGroups.length,
        pendingGroups: pendingGroups.length,
        totalAllocatedSeats: mapped.reduce((sum, g) => sum + g.maxGuests, 0),
        totalConfirmedSeats: confirmedGroups.reduce(
          (sum, g) => sum + (g.latestRsvp?.guestCount ?? 0),
          0,
        ),
      },
      guests: mapped,
    };
  }

  async createGuestGroup(slug: string, dto: CreateGuestGroupDto) {
    const event = await this.prisma.event.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    const token = this.generateInviteToken();
    const created = await this.prisma.guestGroup.create({
      data: {
        eventId: event.id,
        inviteToken: token,
        groupName: dto.groupName.trim(),
        phone: dto.phone?.trim() || null,
        maxGuests: dto.maxGuests ?? 1,
        tableNumber: dto.tableNumber?.trim() || null,
      },
    });

    return {
      ...created,
      invitePath: `/i/${created.inviteToken}`,
      latestRsvp: null,
    };
  }

  async updateGuestGroup(id: string, dto: UpdateGuestGroupDto) {
    const existing = await this.prisma.guestGroup.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Invitado no encontrado');
    }

    const updated = await this.prisma.guestGroup.update({
      where: { id },
      data: {
        groupName: dto.groupName?.trim(),
        phone:
          dto.phone === undefined ? undefined : dto.phone?.trim() || null,
        maxGuests: dto.maxGuests,
        tableNumber:
          dto.tableNumber === undefined
            ? undefined
            : dto.tableNumber?.trim() || null,
      },
    });

    return {
      ...updated,
      invitePath: `/i/${updated.inviteToken}`,
    };
  }

  async regenerateGuestGroupToken(id: string) {
    const existing = await this.prisma.guestGroup.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Invitado no encontrado');
    }

    const updated = await this.prisma.guestGroup.update({
      where: { id },
      data: { inviteToken: this.generateInviteToken() },
    });

    return {
      ...updated,
      invitePath: `/i/${updated.inviteToken}`,
    };
  }

  async deleteGuestGroup(id: string) {
    const existing = await this.prisma.guestGroup.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Invitado no encontrado');
    }

    await this.prisma.guestGroup.delete({ where: { id } });
    return { deleted: true, id };
  }

  async deleteRsvp(id: string) {
    const existing = await this.prisma.rsvpResponse.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Confirmación no encontrada');
    }

    await this.prisma.rsvpResponse.delete({ where: { id } });
    return { deleted: true, id };
  }

  private static readonly GUEST_IMPORT_COLUMNS: TemplateColumn[] = [
    { header: 'Nombre', key: 'groupName', width: 32 },
    { header: 'Telefono', key: 'phone', width: 18 },
    { header: 'Cupos', key: 'maxGuests', width: 12 },
    { header: 'Mesa', key: 'tableNumber', width: 14 },
  ];

  async getGuestsImportTemplate(format: 'xlsx' | 'csv' = 'xlsx') {
    const exampleRows = [
      {
        groupName: 'Familia Pérez Gómez',
        phone: '999888777',
        maxGuests: 4,
        tableNumber: 'Mesa 1',
      },
      {
        groupName: 'María Fernández',
        phone: '988777666',
        maxGuests: 2,
        tableNumber: 'Mesa 2',
      },
    ];

    if (format === 'csv') {
      return {
        buffer: Buffer.from(
          buildTemplateCsv(EventsService.GUEST_IMPORT_COLUMNS, exampleRows),
          'utf-8',
        ),
        mimeType: 'text/csv; charset=utf-8',
        filename: 'plantilla-invitados.csv',
      };
    }

    const buffer = await buildTemplateXlsx(
      'Invitados',
      EventsService.GUEST_IMPORT_COLUMNS,
      exampleRows,
    );
    return {
      buffer,
      mimeType:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      filename: 'plantilla-invitados.xlsx',
    };
  }

  private async evaluateGuestImportRows(
    eventId: string,
    file: Express.Multer.File,
  ) {
    const rawRows = await parseSpreadsheetFile(file);
    const existingGuests = await this.prisma.guestGroup.findMany({
      where: { eventId },
      select: { groupName: true, phone: true },
    });

    const existingNames = new Set(
      existingGuests.map((g) => normalizeTextKey(g.groupName)),
    );
    const existingPhones = new Set(
      existingGuests
        .map((g) => normalizePhoneDigits(g.phone))
        .filter((d) => d.length >= 6),
    );
    const seenNames = new Set<string>();
    const seenPhones = new Set<string>();

    const rows: BulkImportRowResult<{
      groupName: string;
      phone: string | null;
      maxGuests: number;
      tableNumber: string | null;
    }>[] = [];

    for (const raw of rawRows) {
      const groupName = pickFirstValue(raw.values, [
        'nombre',
        'group_name',
        'groupname',
        'invitado',
        'familia',
        'nombre_invitado',
        'nombre_o_familia',
      ]).trim();
      const phone =
        pickFirstValue(raw.values, [
          'telefono',
          'celular',
          'whatsapp',
          'phone',
        ]).trim() || null;
      const maxGuestsRaw = pickFirstValue(raw.values, [
        'cupos',
        'personas',
        'max_guests',
        'maxguests',
        'asientos',
        'invitados',
        'pases',
      ]).trim();
      const tableNumber =
        pickFirstValue(raw.values, [
          'mesa',
          'table_number',
          'tablenumber',
          'nro_mesa',
          'numero_mesa',
        ]).trim() || null;

      let maxGuests = 1;
      const errors: string[] = [];

      if (!groupName) {
        errors.push('El nombre es obligatorio');
      } else if (groupName.length > 120) {
        errors.push('El nombre excede 120 caracteres');
      }

      if (phone && phone.length > 30) {
        errors.push('El teléfono excede 30 caracteres');
      }

      if (maxGuestsRaw) {
        const parsed = Number(maxGuestsRaw);
        if (!Number.isInteger(parsed) || parsed < 1 || parsed > 20) {
          errors.push('Cupos debe ser un entero entre 1 y 20');
        } else {
          maxGuests = parsed;
        }
      }

      if (tableNumber && tableNumber.length > 40) {
        errors.push('Mesa excede 40 caracteres');
      }

      const data = { groupName, phone, maxGuests, tableNumber };

      if (errors.length > 0) {
        rows.push({
          rowNumber: raw.rowNumber,
          status: 'error',
          message: errors.join('. '),
          data,
        });
        continue;
      }

      const nameKey = normalizeTextKey(groupName);
      const phoneKey = normalizePhoneDigits(phone);
      const isDupName = existingNames.has(nameKey) || seenNames.has(nameKey);
      const isDupPhone =
        phoneKey.length >= 6 &&
        (existingPhones.has(phoneKey) || seenPhones.has(phoneKey));

      if (isDupName || isDupPhone) {
        rows.push({
          rowNumber: raw.rowNumber,
          status: 'duplicate',
          message: isDupName
            ? 'Ya existe un invitado con ese nombre'
            : 'Ya existe un invitado con ese teléfono',
          data,
        });
        continue;
      }

      seenNames.add(nameKey);
      if (phoneKey.length >= 6) seenPhones.add(phoneKey);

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

  async previewGuestsImport(slug: string, file: Express.Multer.File) {
    const event = await this.prisma.event.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    return this.evaluateGuestImportRows(event.id, file);
  }

  async commitGuestsImport(slug: string, file: Express.Multer.File) {
    const event = await this.prisma.event.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    const preview = await this.evaluateGuestImportRows(event.id, file);
    const toCreate = preview.rows.filter((r) => r.status === 'new');

    if (toCreate.length === 0) {
      return {
        importedCount: 0,
        skippedDuplicates: preview.summary.duplicateCount,
        errorCount: preview.summary.errorCount,
        summary: preview.summary,
      };
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.guestGroup.createMany({
        data: toCreate.map((row) => ({
          eventId: event.id,
          inviteToken: this.generateInviteToken(),
          groupName: row.data.groupName,
          phone: row.data.phone,
          maxGuests: row.data.maxGuests,
          tableNumber: row.data.tableNumber,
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

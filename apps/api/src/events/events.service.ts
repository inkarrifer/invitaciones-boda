import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, RsvpStatus } from '@prisma/client';
import { GoogleSheetsService } from '../integrations/google-sheets.service';
import { MailService } from '../integrations/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { CreateRsvpDto } from './dto/create-rsvp.dto';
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
        coverImageUrl: true,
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

    return this.prisma.event.update({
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
        themePreset: dto.themePreset,
        whatsappNumber:
          dto.whatsappNumber === undefined
            ? undefined
            : dto.whatsappNumber?.trim() || null,
        googleSheetId:
          dto.googleSheetId === undefined
            ? undefined
            : dto.googleSheetId?.trim() || null,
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
      },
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
      },
    });

    if (!event) {
      throw new NotFoundException(`Evento "${slug}" no encontrado`);
    }

    const fullName = dto.fullName.trim();
    const phone = dto.phone?.trim() || null;
    const email = dto.email?.trim().toLowerCase() || null;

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

    const guestCount =
      dto.status === RsvpStatus.CONFIRMED ? (dto.guestCount ?? 1) : 0;

    const rsvp = await this.prisma.rsvpResponse.create({
      data: {
        eventId: event.id,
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
}

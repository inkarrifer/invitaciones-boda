import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { HonoreeRole, RsvpStatus } from '@prisma/client';
import { EventsService } from './events.service';

describe('EventsService', () => {
  const mockTx = {
    eventHonoree: {
      deleteMany: jest.fn(),
      createMany: jest.fn(),
    },
    event: {
      update: jest.fn(),
    },
  };

  const mockPrisma = {
    event: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
    },
    eventHonoree: mockTx.eventHonoree,
    guestGroup: {
      findUnique: jest.fn(),
    },
    rsvpResponse: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn(
      (fn: (tx: typeof mockTx) => Promise<unknown>) => fn(mockTx),
    ),
  };

  const mockSheets = {
    appendRsvpRow: jest.fn(),
  };

  const mockMail = {
    sendRsvpNotification: jest.fn(),
    sendGuestConfirmation: jest.fn(),
  };

  const mockStorage = {
    uploadImage: jest.fn(),
    deleteImage: jest.fn(),
  };

  let service: EventsService;

  beforeEach(() => {
    jest.clearAllMocks();
    mockPrisma.rsvpResponse.findFirst.mockResolvedValue(null);
    service = new EventsService(
      mockPrisma as never,
      mockSheets as never,
      mockMail as never,
      mockStorage as never,
    );
  });

  it('creates confirmed RSVP, builds wa.me URL, and triggers non-blocking integrations', async () => {
    const createdAt = new Date('2026-12-16T21:00:00.000Z');
    mockPrisma.event.findFirst.mockResolvedValue({
      id: 'ev1',
      slug: 'boda-civil',
      title: 'Nuestra Boda Civil',
      coupleNames: 'Ana & Luis',
      eventDate: new Date('2027-01-25T16:00:00-05:00'),
      venueName: 'Municipalidad',
      venueAddress: 'Av. Central 100',
      whatsappNumber: '+51 999 888 777',
      googleSheetId: 'sheet-123',
    });
    mockPrisma.rsvpResponse.create.mockResolvedValue({
      id: 'rsvp1',
      fullName: 'Carlos Pérez',
      phone: '999111222',
      email: 'carlos@correo.com',
      status: RsvpStatus.CONFIRMED,
      guestCount: 2,
      companionNames: 'María',
      dietaryNotes: null,
      messageToCouple: '¡Felicidades!',
      createdAt,
    });
    mockSheets.appendRsvpRow.mockResolvedValue({ synced: true });
    mockMail.sendRsvpNotification.mockResolvedValue(true);
    mockMail.sendGuestConfirmation.mockResolvedValue(true);
    mockPrisma.rsvpResponse.update.mockResolvedValue({});

    const result = await service.createRsvp('boda-civil', {
      fullName: 'Carlos Pérez',
      phone: '999111222',
      email: 'carlos@correo.com',
      status: RsvpStatus.CONFIRMED,
      guestCount: 2,
      companionNames: 'María',
      messageToCouple: '¡Felicidades!',
    });

    expect(result.id).toBe('rsvp1');
    expect(result.guestCount).toBe(2);
    expect(result.whatsappUrl).toContain('https://wa.me/51999888777?text=');

    await new Promise((resolve) => setImmediate(resolve));
    expect(mockSheets.appendRsvpRow).toHaveBeenCalledTimes(1);
    expect(mockMail.sendRsvpNotification).toHaveBeenCalledTimes(1);
    expect(mockMail.sendGuestConfirmation).toHaveBeenCalledTimes(1);
    expect(mockPrisma.rsvpResponse.update).toHaveBeenCalledWith({
      where: { id: 'rsvp1' },
      data: { sheetSynced: true, sheetSyncError: null },
    });
  });

  it('normalizes guestCount to 0 when status is DECLINED', async () => {
    mockPrisma.event.findFirst.mockResolvedValue({
      id: 'ev1',
      slug: 'boda-civil',
      title: 'Nuestra Boda Civil',
      coupleNames: 'Ana & Luis',
      eventDate: new Date('2027-01-25T16:00:00-05:00'),
      venueName: 'Municipalidad',
      venueAddress: 'Av. Central 100',
      whatsappNumber: null,
      googleSheetId: null,
    });
    mockPrisma.rsvpResponse.create.mockResolvedValue({
      id: 'rsvp2',
      fullName: 'Lucía Gómez',
      phone: null,
      email: null,
      status: RsvpStatus.DECLINED,
      guestCount: 0,
      companionNames: null,
      dietaryNotes: null,
      messageToCouple: null,
      createdAt: new Date(),
    });
    mockSheets.appendRsvpRow.mockResolvedValue({ synced: false });
    mockMail.sendRsvpNotification.mockResolvedValue(false);
    mockMail.sendGuestConfirmation.mockResolvedValue(false);

    const result = await service.createRsvp('boda-civil', {
      fullName: 'Lucía Gómez',
      status: RsvpStatus.DECLINED,
      guestCount: 3,
    });

    expect(mockPrisma.rsvpResponse.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ guestCount: 0 }),
      }),
    );
    expect(result.guestCount).toBe(0);
    expect(result.whatsappUrl).toBeNull();
  });

  it('rejects duplicate RSVP for the same guest name, phone, or email', async () => {
    mockPrisma.event.findFirst.mockResolvedValue({
      id: 'ev1',
      slug: 'boda-civil',
      title: 'Nuestra Boda Civil',
      coupleNames: 'Ana & Luis',
      eventDate: new Date('2027-01-25T16:00:00-05:00'),
      venueName: 'Municipalidad',
      venueAddress: 'Av. Central 100',
      whatsappNumber: null,
      googleSheetId: null,
    });
    mockPrisma.rsvpResponse.findFirst.mockResolvedValue({
      id: 'rsvp1',
      fullName: 'Carlos Pérez',
    });

    await expect(
      service.createRsvp('boda-civil', {
        fullName: 'Carlos Pérez',
        status: RsvpStatus.CONFIRMED,
        guestCount: 2,
      }),
    ).rejects.toThrow(ConflictException);
    expect(mockPrisma.rsvpResponse.create).not.toHaveBeenCalled();
  });

  it('replaces honorees cleanly inside a transaction and orders per role', async () => {
    mockPrisma.event.findUnique.mockResolvedValue({
      id: 'ev1',
      slug: 'boda-civil',
    });
    mockTx.event.update.mockResolvedValue({
      id: 'ev1',
      slug: 'boda-civil',
      honorees: [],
      photos: [],
    });

    await service.updateEvent('boda-civil', {
      honorees: [
        { role: HonoreeRole.BRIDE_PARENT, fullName: '  Yeni Maldonado  ' },
        { role: HonoreeRole.BRIDE_PARENT, fullName: '   ' },
        { role: HonoreeRole.BRIDE_PARENT, fullName: 'Francisco Chipana' },
        {
          role: HonoreeRole.GODPARENT,
          fullName: 'Juan y Rosa',
          label: 'Padrinos de aros',
        },
      ],
    });

    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    expect(mockTx.eventHonoree.deleteMany).toHaveBeenCalledWith({
      where: { eventId: 'ev1' },
    });
    expect(mockTx.eventHonoree.createMany).toHaveBeenCalledWith({
      data: [
        {
          eventId: 'ev1',
          role: HonoreeRole.BRIDE_PARENT,
          fullName: 'Yeni Maldonado',
          label: null,
          sortOrder: 0,
        },
        {
          eventId: 'ev1',
          role: HonoreeRole.BRIDE_PARENT,
          fullName: 'Francisco Chipana',
          label: null,
          sortOrder: 1,
        },
        {
          eventId: 'ev1',
          role: HonoreeRole.GODPARENT,
          fullName: 'Juan y Rosa',
          label: 'Padrinos de aros',
          sortOrder: 0,
        },
      ],
    });
  });

  it('enforces maxGuests when inviteToken is provided even in flexible mode (requiresToken = false)', async () => {
    mockPrisma.event.findFirst.mockResolvedValue({
      id: 'ev1',
      slug: 'boda-civil',
      title: 'Nuestra Boda Civil',
      coupleNames: 'Ana & Luis',
      eventDate: new Date('2027-01-25T16:00:00-05:00'),
      venueName: 'Municipalidad',
      venueAddress: 'Av. Central 100',
      whatsappNumber: null,
      googleSheetId: null,
      requiresToken: false,
    });
    mockPrisma.guestGroup.findUnique.mockResolvedValue({
      id: 'gg1',
      eventId: 'ev1',
      groupName: 'Familia Pérez',
      maxGuests: 2,
      responses: [],
    });

    await expect(
      service.createRsvp('boda-civil', {
        fullName: 'Familia Pérez',
        status: RsvpStatus.CONFIRMED,
        guestCount: 3,
        inviteToken: 'tok12345',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(mockPrisma.rsvpResponse.create).not.toHaveBeenCalled();

    mockPrisma.rsvpResponse.create.mockResolvedValue({
      id: 'rsvp-flex',
      fullName: 'Familia Pérez',
      phone: null,
      email: null,
      status: RsvpStatus.CONFIRMED,
      guestCount: 2,
      companionNames: null,
      dietaryNotes: null,
      messageToCouple: null,
      createdAt: new Date(),
    });
    mockSheets.appendRsvpRow.mockResolvedValue({ synced: false });
    mockMail.sendRsvpNotification.mockResolvedValue(false);
    mockMail.sendGuestConfirmation.mockResolvedValue(false);

    const res = await service.createRsvp('boda-civil', {
      fullName: 'Familia Pérez',
      status: RsvpStatus.CONFIRMED,
      guestCount: 2,
      inviteToken: 'tok12345',
    });

    expect(res.id).toBe('rsvp-flex');
    expect(mockPrisma.rsvpResponse.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ guestGroupId: 'gg1', guestCount: 2 }),
      }),
    );
  });

  it('persists separate reception venue fields and clears them when null', async () => {
    mockPrisma.event.findUnique.mockResolvedValue({
      id: 'ev1',
      slug: 'boda-religiosa',
    });
    mockTx.event.update.mockResolvedValue({
      id: 'ev1',
      slug: 'boda-religiosa',
      hasSeparateReception: true,
      receptionVenueName: 'Salón Imperial',
      honorees: [],
      photos: [],
    });

    await service.updateEvent('boda-religiosa', {
      hasSeparateReception: true,
      receptionDate: '2027-04-10T20:00:00.000Z',
      receptionVenueName: '  Salón Imperial  ',
      receptionVenueAddress: '  Av. El Sol 500  ',
      receptionMapUrl: 'https://maps.google.com/?q=salon',
      themePreset: 'royal-botanical',
    });

    expect(mockTx.event.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { slug: 'boda-religiosa' },
        data: expect.objectContaining({
          hasSeparateReception: true,
          receptionDate: new Date('2027-04-10T20:00:00.000Z'),
          receptionVenueName: 'Salón Imperial',
          receptionVenueAddress: 'Av. El Sol 500',
          receptionMapUrl: 'https://maps.google.com/?q=salon',
          themePreset: 'royal-botanical',
        }),
      }),
    );
  });

  it('enforces token and maxGuests in strict mode (requiresToken = true)', async () => {
    mockPrisma.event.findFirst.mockResolvedValue({
      id: 'ev2',
      slug: 'boda-religiosa',
      title: 'Boda Religiosa',
      coupleNames: 'Ana & Luis',
      eventDate: new Date('2027-04-10T18:00:00-05:00'),
      venueName: 'Iglesia',
      venueAddress: 'Plaza Mayor',
      whatsappNumber: null,
      googleSheetId: null,
      requiresToken: true,
    });

    await expect(
      service.createRsvp('boda-religiosa', {
        fullName: 'Sin Token',
        status: RsvpStatus.CONFIRMED,
        guestCount: 1,
      }),
    ).rejects.toThrow(ForbiddenException);

    mockPrisma.guestGroup.findUnique.mockResolvedValue({
      id: 'gg2',
      eventId: 'ev2',
      groupName: 'Familia Gómez',
      maxGuests: 2,
      responses: [],
    });

    await expect(
      service.createRsvp('boda-religiosa', {
        fullName: 'Familia Gómez',
        status: RsvpStatus.CONFIRMED,
        guestCount: 3,
        inviteToken: 'tok99999',
      }),
    ).rejects.toThrow(BadRequestException);
  });
});

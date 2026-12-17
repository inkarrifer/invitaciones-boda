import { ConflictException } from '@nestjs/common';
import { RsvpStatus } from '@prisma/client';
import { EventsService } from './events.service';

describe('EventsService', () => {
  const mockPrisma = {
    event: {
      findFirst: jest.fn(),
    },
    rsvpResponse: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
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
});

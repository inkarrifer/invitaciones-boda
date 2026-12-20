import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventType, HonoreeRole, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class BootstrapService implements OnModuleInit {
  private readonly logger = new Logger(BootstrapService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit() {
    await this.ensureInitialAdmin();
    await this.ensureDefaultEvent();
  }

  private async ensureInitialAdmin() {
    const userCount = await this.prisma.user.count();
    if (userCount > 0) return;

    const email = (
      this.configService.get<string>('ADMIN_EMAIL') ||
      'admin@invitaciones.local'
    )
      .trim()
      .toLowerCase();
    const password =
      this.configService.get<string>('ADMIN_PASSWORD') || 'Admin123!';
    const name =
      this.configService.get<string>('ADMIN_NAME') || 'Administrador';

    const passwordHash = await bcrypt.hash(password, 10);

    await this.prisma.user.create({
      data: {
        email,
        name,
        passwordHash,
        role: UserRole.ADMIN,
        isActive: true,
      },
    });

    this.logger.log(`Usuario administrador inicial creado: ${email}`);
  }

  private async ensureDefaultEvent() {
    const eventCount = await this.prisma.event.count();
    if (eventCount > 0) return;

    const registry = await this.prisma.giftRegistry.create({
      data: {
        name: 'Nuestra Mesa de Regalos',
      },
    });

    await this.prisma.event.create({
      data: {
        slug: 'boda-civil',
        type: EventType.CIVIL,
        title: 'Nuestra Boda Civil',
        coupleNames: 'Novia & Novio',
        welcomeMessage:
          'Queremos compartir contigo la alegría de dar este paso tan especial en una ceremonia íntima junto a quienes más queremos.',
        eventDate: new Date('2027-01-25T16:00:00-05:00'),
        venueName: 'Por definir',
        venueAddress: 'Por definir',
        dressCode: 'Formal / Elegante',
        themePreset: 'champagne',
        giftRegistryId: registry.id,
        requiresToken: false,
        isActive: true,
        honorees: {
          create: [
            {
              role: HonoreeRole.BRIDE_PARENT,
              fullName: 'Yeni Maldonado',
              sortOrder: 0,
            },
            {
              role: HonoreeRole.BRIDE_PARENT,
              fullName: 'Francisco Chipana',
              sortOrder: 1,
            },
            {
              role: HonoreeRole.GROOM_PARENT,
              fullName: 'Zarita Madilene Melo',
              sortOrder: 0,
            },
            {
              role: HonoreeRole.GROOM_PARENT,
              fullName: 'Cesar Javier Mejía',
              sortOrder: 1,
            },
            {
              role: HonoreeRole.WITNESS,
              fullName: 'Noelia Pérez',
              sortOrder: 0,
            },
            {
              role: HonoreeRole.WITNESS,
              fullName: 'Elice Fernández',
              sortOrder: 1,
            },
          ],
        },
      },
    });

    this.logger.log('Evento inicial "boda-civil" creado automáticamente.');
  }
}

import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventType, UserRole } from '@prisma/client';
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
        requiresToken: false,
        isActive: true,
      },
    });

    this.logger.log('Evento inicial "boda-civil" creado automáticamente.');
  }
}

import { EventType, HonoreeRole, PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const adminEmail =
    process.env.ADMIN_EMAIL || 'admin@invitaciones.local';
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin123!';
  const adminName = process.env.ADMIN_NAME || 'Administrador';

  const passwordHash = await bcrypt.hash(adminPassword, 10);

  const adminUser = await prisma.user.upsert({
    where: { email: adminEmail.toLowerCase() },
    update: {},
    create: {
      email: adminEmail.toLowerCase(),
      name: adminName,
      passwordHash,
      role: UserRole.ADMIN,
      isActive: true,
    },
  });

  const civilEvent = await prisma.event.upsert({
    where: { slug: 'boda-civil' },
    update: {},
    create: {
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

  const existingHonorees = await prisma.eventHonoree.count({
    where: { eventId: civilEvent.id },
  });

  if (existingHonorees === 0) {
    await prisma.eventHonoree.createMany({
      data: [
        {
          eventId: civilEvent.id,
          role: HonoreeRole.BRIDE_PARENT,
          fullName: 'Yeni Maldonado',
          sortOrder: 0,
        },
        {
          eventId: civilEvent.id,
          role: HonoreeRole.BRIDE_PARENT,
          fullName: 'Francisco Chipana',
          sortOrder: 1,
        },
        {
          eventId: civilEvent.id,
          role: HonoreeRole.GROOM_PARENT,
          fullName: 'Zarita Madilene Melo',
          sortOrder: 0,
        },
        {
          eventId: civilEvent.id,
          role: HonoreeRole.GROOM_PARENT,
          fullName: 'Cesar Javier Mejía',
          sortOrder: 1,
        },
        {
          eventId: civilEvent.id,
          role: HonoreeRole.WITNESS,
          fullName: 'Noelia Pérez',
          sortOrder: 0,
        },
        {
          eventId: civilEvent.id,
          role: HonoreeRole.WITNESS,
          fullName: 'Elice Fernández',
          sortOrder: 1,
        },
      ],
    });
  }

  if (!civilEvent.giftRegistryId) {
    let registry = await prisma.giftRegistry.findFirst({
      orderBy: { createdAt: 'asc' },
    });
    if (!registry) {
      registry = await prisma.giftRegistry.create({
        data: {
          name: 'Nuestra Mesa de Regalos',
        },
      });
    }
    await prisma.event.update({
      where: { id: civilEvent.id },
      data: { giftRegistryId: registry.id },
    });
  }

  console.log('Seed completado:', {
    adminEmail: adminUser.email,
    eventSlug: civilEvent.slug,
  });
}

main()
  .catch((error) => {
    console.error('Error en seed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

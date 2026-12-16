import { EventType, PrismaClient, UserRole } from '@prisma/client';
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

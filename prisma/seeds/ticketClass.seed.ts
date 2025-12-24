import { prisma } from '../../src/config/prisma';

const ticketClasses = [
  {
    name: 'Gold',
    description: 'Premium ticket class with best seats and amenities',
    is_active: true,
    is_deleted: false,
  },
  {
    name: 'Platinum',
    description: 'Luxury Ticket Class with the best in class comfort and amenities',
    is_active: true,
    is_deleted: false,
  },
  {
    name: 'Silver',
    description: 'Comfortable Ticket class with affordable experience',
    is_active: true,
    is_deleted: false,
  },
  {
    name: 'General',
    description: 'General Admission Ticket Class',
    is_active: true,
    is_deleted: false,
  },
];

/**
 * Upsert helper function for ticket_class (since there's no unique constraint on name)
 */
async function upsertTicketClass(data: {
  name: string;
  description?: string | null;
  is_active?: boolean;
  is_deleted?: boolean;
  organization_id: number;
}) {
  const existing = await prisma.ticket_class.findFirst({
    where: {
      name: data.name,
      is_deleted: false,
    },
  });

  if (existing) {
    return prisma.ticket_class.update({
      where: { id: existing.id },
      data: {
        description: data.description,
        is_active: data.is_active,
      },
    });
  } else {
    return prisma.ticket_class.create({
      data: {
        name: data.name,
        description: data.description,
        is_active: data.is_active ?? true,
        is_deleted: data.is_deleted ?? false,
        organization_id: data.organization_id,
      },
    });
  }
}

export async function seedTicketClasses(organization_id: number) {
  console.log('🎫 Seeding Ticket Classes...');
  const createdTicketClasses: number[] = [];

  for (const ticketClass of ticketClasses) {
    const ticketClassData = await upsertTicketClass({
      name: ticketClass.name,
      description: ticketClass.description,
      is_active: ticketClass.is_active,
      is_deleted: ticketClass.is_deleted,
      organization_id: organization_id,
    });

    createdTicketClasses.push(ticketClassData.id);
  }

  console.log('✅ Ticket Classes seeded.');
  return createdTicketClasses;
}

if (require.main === module) {
  (async () => {
    try {
      const organization = await prisma.organization.findFirst({
        where: { is_deleted: false, is_active: true },
      });
      if (!organization) throw new Error('Organization must be seeded first.');
      await seedTicketClasses(organization.id);
      console.log('Ticket Class seeding completed.');
    } catch (err) {
      console.error('Ticket Class seeding failed:', err);
      process.exit(1);
    } finally {
      await prisma.$disconnect();
    }
  })();
}

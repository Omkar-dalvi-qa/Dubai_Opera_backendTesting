import { prisma } from '../../src/config/prisma';

const ticketTypes = [
  {
    name: 'Adult',
    description: 'Standard adult ticket',
    refundable: true,
    transferable: true,
    allow_reschedule: true,
    is_active: true,
    is_deleted: false,
  },
  {
    name: 'Child',
    description: 'Ticket for children (typically ages 3-12)',
    refundable: true,
    transferable: false,
    allow_reschedule: true,
    is_active: true,
    is_deleted: false,
  },
  {
    name: 'Senior',
    description: 'Ticket for senior citizens (typically 65+)',
    refundable: true,
    transferable: true,
    allow_reschedule: true,
    is_active: true,
    is_deleted: false,
  },
  {
    name: 'Infant',
    description: 'Ticket for infants (typically under 3 years)',
    refundable: true,
    transferable: false,
    allow_reschedule: true,
    is_active: true,
    is_deleted: false,
  },
  {
    name: 'Student',
    description: 'Ticket for students with valid ID',
    refundable: true,
    transferable: false,
    allow_reschedule: true,
    is_active: true,
    is_deleted: false,
  },
];

/**
 * Upsert helper function for ticket_type (since there's no unique constraint on name)
 */
async function upsertTicketType(data: {
  name: string;
  description?: string | null;
  image_url?: string | null;
  valid_from?: Date | null;
  refundable?: boolean;
  transferable?: boolean;
  allow_reschedule?: boolean;
  rules_json?: any;
  is_active?: boolean;
  is_deleted?: boolean;
  organization_id: number;
}) {
  const existing = await prisma.ticket_type.findFirst({
    where: {
      name: data.name,
      is_deleted: false,
    },
  });

  if (existing) {
    return prisma.ticket_type.update({
      where: { id: existing.id },
      data: {
        description: data.description,
        image_url: data.image_url,
        valid_from: data.valid_from,
        refundable: data.refundable,
        transferable: data.transferable,
        allow_reschedule: data.allow_reschedule,
        rules_json: data.rules_json,
        is_active: data.is_active,
      },
    });
  } else {
    return prisma.ticket_type.create({
      data: {
        name: data.name,
        description: data.description,
        image_url: data.image_url,
        valid_from: data.valid_from,
        refundable: data.refundable ?? false,
        transferable: data.transferable ?? false,
        allow_reschedule: data.allow_reschedule ?? false,
        rules_json: data.rules_json,
        is_active: data.is_active ?? true,
        is_deleted: data.is_deleted ?? false,
        organization_id: data.organization_id,
      },
    });
  }
}

export async function seedTicketTypes(organization_id: number) {
  console.log('🎟️ Seeding Ticket Types...');
  const createdTicketTypes: number[] = [];

  for (const ticketType of ticketTypes) {
    const ticketTypeData = await upsertTicketType({
      name: ticketType.name,
      description: ticketType.description,
      refundable: ticketType.refundable,
      transferable: ticketType.transferable,
      allow_reschedule: ticketType.allow_reschedule,
      is_active: ticketType.is_active,
      is_deleted: ticketType.is_deleted,
      organization_id: organization_id,
    });

    createdTicketTypes.push(ticketTypeData.id);
  }

  console.log('✅ Ticket Types seeded.');
  return createdTicketTypes;
}

if (require.main === module) {
  (async () => {
    try {
      const organization = await prisma.organization.findFirst({
        where: { is_deleted: false, is_active: true },
      });
      if (!organization) throw new Error('Organization must be seeded first.');
      await seedTicketTypes(organization.id);
      console.log('Ticket Type seeding completed.');
    } catch (err) {
      console.error('Ticket Type seeding failed:', err);
      process.exit(1);
    } finally {
      await prisma.$disconnect();
    }
  })();
}

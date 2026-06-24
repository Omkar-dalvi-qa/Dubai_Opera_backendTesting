import { prisma } from '../src/config/prisma';

async function main() {
  const bu = await prisma.business_unit.findFirst({
    where: { code: 'DXB-OPERA', is_deleted: false },
    select: { id: true },
  });
  if (!bu) { console.error('DXB-OPERA business unit not found'); return; }

  const existing = await prisma.location.findFirst({
    where: { business_unit_id: bu.id, is_deleted: false },
    select: { id: true, name: true },
  });
  if (existing) { console.log('Location already exists:', existing); return; }

  const loc = await prisma.location.create({
    data: {
      name: 'Dubai Opera - Main Auditorium',
      code: 'DXB-OPERA-MAIN-AUD',
      description: 'Dubai Opera main auditorium',
      business_unit_id: bu.id,
      capacity_type: 'FIXED',
      cumulative_capacity: 2000,
      is_active: true,
      is_deleted: false,
    },
  });
  console.log('Created location:', loc.id, loc.name);
  await prisma.$disconnect();
}

main().catch(console.error);

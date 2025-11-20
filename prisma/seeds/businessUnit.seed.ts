// prisma/seeds/businessUnit.seed.ts
// import { PrismaClient } from '@prisma/client';
// const prisma = new PrismaClient();
import { prisma } from '../../src/config/prisma';


export async function seedBusinessUnits(organization_id: string) {
  console.log('➡️ Creating Business Units...');

  const bu1 = await prisma.business_unit.create({
    data: {
      organization_id,
      name: 'First Business Unit',
      code: 'FIRST-BU',
      city: 'New York',
      country: 'USA',
    },
  });

  const bu2 = await prisma.business_unit.create({
    data: {
      organization_id,
      name: 'Second Business Unit',
      code: 'SEC-BU',
      city: 'Los Angeles',
      country: 'USA',
    },
  });

  console.log('✅ Created 2 Business Units');

  return [bu1.id, bu2.id];
}

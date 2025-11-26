// prisma/seeds/businessUnit.seed.ts
// import { PrismaClient } from '@prisma/client';
// const prisma = new PrismaClient();
import { prisma } from '../../src/config/prisma';

export async function seedBusinessUnits(
  organization_id: string,
  country_id: string,
  city_ids: string[],
) {
  console.log('➡️ Seeding Business Units...');

  const businessUnits = [
    {
      name: 'First Business Unit',
      code: 'FIRST-BU',
      city_id: city_ids[0],
    },
    {
      name: 'Second Business Unit',
      code: 'SEC-BU',
      city_id: city_ids[1],
    },
  ];

  const businessUnitIds: string[] = [];
  let createdCount = 0;
  let updatedCount = 0;

  for (const bu of businessUnits) {
    try {
      const existing = await prisma.business_unit.findFirst({
        where: {
          organization_id,
          code: bu.code,
          is_deleted: false,
        },
      });

      let businessUnit;
      if (existing) {
        businessUnit = await prisma.business_unit.update({
          where: { id: existing.id },
          data: {
            name: bu.name,
            country_id,
            city_id: bu.city_id,
            is_active: true,
            is_deleted: false,
          },
        });
        updatedCount++;
      } else {
        businessUnit = await prisma.business_unit.create({
          data: {
            organization_id,
            name: bu.name,
            code: bu.code,
            country_id,
            city_id: bu.city_id,
            is_active: true,
            is_deleted: false,
          },
        });
        createdCount++;
      }
      businessUnitIds.push(businessUnit.id);
    } catch (error) {
      console.error(`❌ Error seeding business unit ${bu.code}:`, error);
    }
  }

  console.log(
    `✅ Business Units seeded successfully! (Created: ${createdCount}, Updated: ${updatedCount})`,
  );

  return businessUnitIds;
}

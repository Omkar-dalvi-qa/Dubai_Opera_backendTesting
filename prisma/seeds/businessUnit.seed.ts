import { CapacityType } from '@prisma/client';
import { prisma } from '../../src/config/prisma';

export async function seedBusinessUnits(
  organization_id: number,
  country_id: number,
  timezone_id: number,
  city_ids: number[],
) {
  console.log('➡️ Seeding Business Units...');

  const businessUnits = [
   
    // {
    //   name: 'Dubai Ice Rink',
    //   code: 'ICE-RNK',
    //   city_id: city_ids[0],
    //   registration_number: 'REG-BU-045',
    //   description: 'Dubai Ice Rink is a leading ice skating rink in Dubai',
    //   is_franchise: false,
    //   logo_url: '/uploads/bu/icerink.png',
    //   address_line1: 'Downtown Boulevard',
    //   phone_primary: '971500000112',
    //   email_primary: 'info@dubaiicerink.com',
    //   capacity_type: 'FIXED',
    //   cumulative_capacity: 100,
    // },
    // {
    //   name: 'SkyViews Attraction',
    //   code: 'SKY-VIEW',
    //   city_id: city_ids[0],
    //   registration_number: 'REG-BU-078',
    //   description: 'SkyViews Attraction is a leading attraction in Dubai',
    //   is_franchise: true,
    //   logo_url: '/uploads/bu/skyviews.png',
    //   address_line1: 'Sheikh Mohammed Bin Rashid Blvd',
    //   phone_primary: '971500000113',
    //   email_primary: 'info@skyviewsattraction.com',
    //   capacity_type: 'FIXED',
    //   cumulative_capacity: 100,
    // },
    // {
    //   name: 'At The Top',
    //   code: 'ATT-BURJK',
    //   city_id: city_ids[0],
    //   registration_number: 'REG-BU-011',
    //   description: 'At The Top is a leading attraction in Dubai',
    //   is_franchise: false,
    //   logo_url: '/uploads/bu/att.png',
    //   address_line1: 'Sheikh Mohammed Bin Rashid Blvd',
    //   phone_primary: '971500000114',
    //   email_primary: 'info@attburjk.com',
    //   capacity_type: 'FIXED',
    //   cumulative_capacity: 100,
    // },
    {
      name: 'Dubai Opera',
      code: 'DXB-OPERA',
      city_id: city_ids[0],
      registration_number: 'REG-BU-092',
      description: 'Dubai Opera is a performing arts centre in Downtown Dubai',
      is_franchise: false,
      logo_url: '/uploads/bu/dubaiopera.png',
      address_line1: 'Opera District, Downtown Dubai',
      phone_primary: '971500000115',
      email_primary: 'info@dubaiopera.com',
      capacity_type: 'FIXED',
      cumulative_capacity: 500,
    },
  ];

  const taxType = await prisma.tax_type.findFirst({
    where: { code: 'TAX-VAT-STD', is_deleted: false },
    select: { id: true },
  });

  if (!taxType) {
    throw new Error('Required tax type not found. Please run tax type seed first.');
  }

  const businessUnitIds: number[] = [];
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
            ...bu,
            organization_id,
            country_id,
            timezone_id,
            is_active: true,
            is_deleted: false,
            capacity_type: bu.capacity_type as CapacityType,
            cumulative_capacity: bu.cumulative_capacity,
          },
          select: { id: true },
        });

        updatedCount++;
      } else {
        businessUnit = await prisma.business_unit.create({
          data: {
            ...bu,
            organization_id,
            country_id,
            timezone_id,
            is_active: true,
            is_deleted: false,
            capacity_type: bu.capacity_type as CapacityType,
            cumulative_capacity: bu.cumulative_capacity,
          },
        });

        createdCount++;
      }

      const existingTax = await prisma.business_unit_tax_type.findFirst({
        where: {
          business_unit_id: businessUnit.id,
          tax_type_id: taxType.id,
          is_deleted: false,
        },
        select: { id: true },
      });

      if (!existingTax) {
        await prisma.business_unit_tax_type.create({
          data: {
            business_unit_id: businessUnit.id,
            tax_type_id: taxType.id,
            is_active: true,
            is_deleted: false,
          },
          select: { id: true },
        });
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

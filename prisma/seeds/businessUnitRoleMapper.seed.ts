// prisma/seeds/businessUnitRoleMapper.seed.ts
// import { PrismaClient } from '@prisma/client';
// const prisma = new PrismaClient();
import { prisma } from '../../src/config/prisma';

export async function seedBusinessUnitRoleMapper(
  organization_id: string,
  role_id: string,
  // business_unit_ids: string[],
) {
  console.log('➡️ Mapping Role → Business Units...');

  let mapperID;

  // for (const buId of business_unit_ids) {
  // const mapper = await prisma.business_unit_role_mapper.upsert({
  //   where: {
  //     business_unit_id_organization_id_role_id: {
  //       business_unit_id: null,
  //       organization_id,
  //       role_id,
  //     },
  //   },
  //   update: {
  //     is_active: true,
  //     is_deleted: false,
  //   },
  //   create: {
  //     business_unit_id: null,
  //     organization_id,
  //     role_id,
  //     is_active: true,
  //     is_deleted: false,
  //   },
  // });

  const mapper = await prisma.business_unit_role_mapper.findFirst({
    where: {
      organization_id,
      role_id,
      is_deleted: false,
      is_active: true,
      business_unit_id: null,
    },
    select: {
      id: true,
    },
  });

  if (mapper) {
    mapperID = mapper.id;
  } else {
    const newMapper = await prisma.business_unit_role_mapper.create({
      data: {
        organization_id,
        role_id,
        is_active: true,
        is_deleted: false,
        business_unit_id: null,
      },
      select: {
        id: true,
      },
    });
    mapperID = newMapper.id;
  }

  // }

  console.log(`✅ Mapped Role to Business Unit Role Mapper with null business unit`);

  return mapperID; // ← used to seed menus
}

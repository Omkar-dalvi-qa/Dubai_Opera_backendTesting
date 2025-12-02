import { prisma } from '../../src/config/prisma';

export async function seedSuperAdminBusinessUnitRoleMapper(
  organization_id: string,
  role_id: string,
) {
  console.log('➡️ Mapping Role → Business Units...');

  let mapperID;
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

export async function seedBusinessUnitRoleMapper(
  organization_id: string,
  role_ids: string[],
  business_unit_ids: string[],
) {
  console.log('➡️ Mapping Role → Business Units...');

  const createdMapperIDs: string[] = [];
  for (const role_id of role_ids) {
    for (const business_unit_id of business_unit_ids) {
      
      const mapper = await prisma.business_unit_role_mapper.findFirst({
        where: {
          organization_id,
          role_id,
          is_deleted: false,
          is_active: true,
          business_unit_id: business_unit_id,
        },
        select: {
          id: true,
        },
      });

      if (mapper) {
        createdMapperIDs.push(mapper.id);
      } else {
        console.log(`➡️ Mapping Role ${role_id}  → Business Unit ${business_unit_id}...`);
        const newMapper = await prisma.business_unit_role_mapper.create({
          data: {
            organization_id,
            role_id,
            is_active: true,
            is_deleted: false,
            business_unit_id: business_unit_id,
          },
          select: {
            id: true,
          },
        });
        createdMapperIDs.push(newMapper.id);
      }
    }
  }

  console.log(`✅ Mapped Roles to Business Unit Role Mappers`);

  return createdMapperIDs; // ← used to seed menus
}

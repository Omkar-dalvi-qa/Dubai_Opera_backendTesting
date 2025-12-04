import { prisma } from '../../src/config/prisma';

export async function seedSuperAdminBusinessUnitRoleMapper(
  organization_id: string,
  role_id: string,
) {
  console.log('➡️ Mapping Role → Business Units...');

  // Check for existing mapper without is_deleted filter to catch all records
  // This prevents unique constraint violations
  const existingMapper = await prisma.business_unit_role_mapper.findFirst({
    where: {
      organization_id,
      role_id,
      business_unit_id: null,
    },
    select: {
      id: true,
    },
  });

  let mapperID;
  if (existingMapper) {
    // Update existing mapper to ensure it's active and not deleted
    const mapper = await prisma.business_unit_role_mapper.update({
      where: { id: existingMapper.id },
      data: {
        is_active: true,
        is_deleted: false,
      },
      select: {
        id: true,
      },
    });
    mapperID = mapper.id;
  } else {
    // Create new mapper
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
      // Check for existing mapper without is_deleted filter to catch all records
      // This prevents unique constraint violations
      const existingMapper = await prisma.business_unit_role_mapper.findFirst({
        where: {
          organization_id,
          role_id,
          business_unit_id: business_unit_id,
        },
        select: {
          id: true,
        },
      });

      let mapper;
      if (existingMapper) {
        // Update existing mapper to ensure it's active and not deleted
        mapper = await prisma.business_unit_role_mapper.update({
          where: { id: existingMapper.id },
          data: {
            is_active: true,
            is_deleted: false,
          },
          select: {
            id: true,
          },
        });
      } else {
        // Create new mapper
        mapper = await prisma.business_unit_role_mapper.create({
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
      }

      createdMapperIDs.push(mapper.id);
    }
  }

  console.log(`✅ Mapped Roles to Business Unit Role Mappers`);

  return createdMapperIDs; // ← used to seed menus
}

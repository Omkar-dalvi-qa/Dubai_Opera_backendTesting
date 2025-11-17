// prisma/seeds/businessUnitRoleMapper.seed.ts
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

export async function seedBusinessUnitRoleMapper(
  organization_id: string,
  role_id: string,
  business_unit_ids: string[],
) {
  console.log('➡️ Mapping Role → Business Units...');

  const mapperIds: string[] = [];

  for (const buId of business_unit_ids) {
    const mapper = await prisma.business_unit_role_mapper.upsert({
      where: {
        business_unit_id_organization_id_role_id: {
          business_unit_id: buId,
          organization_id,
          role_id,
        },
      },
      update: {},
      create: {
        business_unit_id: buId,
        organization_id,
        role_id,
      },
    });

    mapperIds.push(mapper.id);
  }

  console.log(`✅ Mapped Role to ${mapperIds.length} Business Units`);

  return mapperIds; // ← used to seed menus
}

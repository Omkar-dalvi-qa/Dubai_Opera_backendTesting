import { prisma } from '@/config/prisma';

export const isSuperAdmin = async (role_id: string) => {
  const role = await prisma.roles.findUnique({
    where: {
      id: role_id,
      is_deleted: false,
    },
    select: {
      name: true,
    },
  });

  return role?.name === 'superadmin';
};

export const checkUserDataScope = async (userId: string) => {
  const user = await prisma.users.findFirst({
    where: {
      id: userId,
      is_deleted: false,
      is_active: true,
    },
    select: {
      organization_id: true,
      userBusinessUnitMaps: {
        select: {
          business_unit_id: true,
          userLocationMaps: {
            select: {
              location_id: true,
              userSubLocationMaps: {
                select: {
                  sub_location_id: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!user) {
    return null;
  }

  const userDataScope = {
    organization_id: user?.organization_id,
    business_unit_id: user?.userBusinessUnitMaps?.map(map => map.business_unit_id),
    location_id: user?.userBusinessUnitMaps?.map(map =>
      map.userLocationMaps?.map(loc => loc.location_id).flat(),
    ),
    sub_location_id: user?.userBusinessUnitMaps?.map(map =>
      map.userLocationMaps
        ?.map(loc => loc.userSubLocationMaps?.map(sub => sub.sub_location_id))
        .flat(),
    ),
  };

  return userDataScope;
};

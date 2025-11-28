import { prisma } from '@/config/prisma';
import { UserDataScope } from '@/types';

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
        },
      },
      userLocationMaps: {
        select: {
          location_id: true,
        },
      },
      userSubLocationMaps: {
        select: {
          sub_location_id: true,
        },
      },
    },
  });

  if (!user) return null;

  const business_unit_ids = user.userBusinessUnitMaps?.map(bu => bu.business_unit_id) ?? [];

  const location_ids = user.userLocationMaps?.map(loc => loc.location_id) ?? [];

  const sub_location_ids = user.userSubLocationMaps?.map(sub => sub.sub_location_id) ?? [];

  return {
    organization: user.organization_id,
    business_unit: business_unit_ids,
    location: location_ids,
    sub_location: sub_location_ids,
  };
};

export const isOrganizationUser = (data_scope: UserDataScope) => {
  const { organization, business_unit, location, sub_location } = data_scope;

  if (
    organization &&
    business_unit.length === 0 &&
    location.length === 0 &&
    sub_location.length === 0
  ) {
    return true;
  }
  return false;
};

export const isBusinessUnitUser = (data_scope: UserDataScope) => {
  const { organization, business_unit, location, sub_location } = data_scope;
  if (
    organization &&
    business_unit.length > 0 &&
    location.length === 0 &&
    sub_location.length === 0
  ) {
    return true;
  }
  return false;
};

export const isLocationUser = (data_scope: UserDataScope) => {
  const { organization, business_unit, location, sub_location } = data_scope;
  if (
    organization &&
    business_unit.length > 0 &&
    location.length > 0 &&
    sub_location.length === 0
  ) {
    return true;
  }
  return false;
};

export const isSubLocationUser = (data_scope: UserDataScope) => {
  const { organization, business_unit, location, sub_location } = data_scope;
  if (organization && business_unit.length > 0 && location.length > 0 && sub_location.length > 0) {
    return true;
  }
  return false;
};


 // Convert DateTime to time string (HH:MM format)
 export const formatTimeToString = (dateTime: Date | null): string | null => {
  if (!dateTime) return null;
  const hours = dateTime.getHours().toString().padStart(2, '0');
  const minutes = dateTime.getMinutes().toString().padStart(2, '0');
  return `${hours}:${minutes}`;
};
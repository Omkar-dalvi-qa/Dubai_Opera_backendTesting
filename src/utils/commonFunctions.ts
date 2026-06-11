import { prisma } from '@/config/prisma';
import { UserDataScope } from '@/types';
import { DateTime } from 'luxon';
import { Request } from 'express';

export const isSuperAdmin = async (role_id: number) => {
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

export const checkUserDataScope = async (userId: number) => {
  const user = await prisma.users.findFirst({
    where: {
      id: userId,
      is_deleted: false,
      is_active: true,
    },
    select: {
      organization_id: true,
      organization: {
        select: {
          country_id: true,
        },
      },
      userBusinessUnitMaps: {
        where: {
          business_unit: {
            is_active: true,
            is_deleted: false,
          },
        },
        select: {
          business_unit_id: true,
          business_unit: {
            select: {
              name: true,
              country_id: true,
              has_course: true,
              has_cashcard: true,
              has_event: true,
            },
          },
          userLocationMaps: {
            where: {
              location: {
                is_active: true,
                is_deleted: false,
              },
            },
            select: {
              location_id: true,
              location: {
                select: {
                  name: true,
                  country_id: true,
                },
              },
              userSubLocationMaps: {
                where: {
                  sub_location: {
                    is_active: true,
                    is_deleted: false,
                  },
                },
                select: {
                  sub_location_id: true,
                  sub_location: {
                    select: {
                      name: true,
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!user) return null;

  const business_unit_ids = user.userBusinessUnitMaps?.map(bu => bu.business_unit_id) ?? [];

  const location_ids =
    user.userBusinessUnitMaps?.flatMap(
      bu => bu.userLocationMaps?.map(loc => loc.location_id) ?? [],
    ) ?? [];

  const sub_location_ids =
    user.userBusinessUnitMaps?.flatMap(
      bu =>
        bu.userLocationMaps?.flatMap(
          loc => loc.userSubLocationMaps?.map(sub => sub.sub_location_id) ?? [],
        ) ?? [],
    ) ?? [];

  let properties: {
    id: number;
    name: string;
    label: string;
    user_type: 'business_unit' | 'location' | 'sub_location';
    country_id: number;
    has_course: boolean;
    has_cashcard: boolean;
    has_event: boolean;
  }[] = [];

  for (const bu of user.userBusinessUnitMaps) {
    if (!bu.userLocationMaps.length) {
      properties.push({
        id: bu.business_unit_id,
        name: bu.business_unit.name,
        label: bu.business_unit.name,
        user_type: 'business_unit',
        country_id: bu.business_unit.country_id ?? user.organization.country_id ?? 0,
        has_course: bu.business_unit.has_course,
        has_cashcard: bu.business_unit.has_cashcard,
        has_event: bu.business_unit.has_event,
      });
      continue;
    }

    for (const loc of bu.userLocationMaps) {
      if (!loc.userSubLocationMaps.length) {
        properties.push({
          id: loc.location_id,
          name: bu.business_unit.name + ' - ' + loc.location.name,
          label: bu.business_unit.name,
          user_type: 'location',
          country_id: loc.location.country_id ?? user.organization.country_id ?? 0,
          has_course: bu.business_unit.has_course,
          has_cashcard: bu.business_unit.has_cashcard,
          has_event: bu.business_unit.has_event,
        });
        continue;
      }

      for (const sub of loc.userSubLocationMaps) {
        properties.push({
          id: sub.sub_location_id,
          name: bu.business_unit.name + ' - ' + loc.location.name + ' - ' + sub.sub_location.name,
          label: bu.business_unit.name,
          user_type: 'sub_location',
          country_id: loc.location.country_id ?? user.organization.country_id ?? 0,
          has_course: bu.business_unit.has_course,
          has_cashcard: bu.business_unit.has_cashcard,
          has_event: bu.business_unit.has_event,
        });
      }
    }
  }

  // console.log('properties ====>', properties);

  return {
    organization: user.organization_id,
    business_unit: business_unit_ids,
    location: location_ids,
    sub_location: sub_location_ids,
    properties,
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

const TZ = 'Asia/Kolkata';

export const formatDate = (date: Date, dateFormat: string) => {
  return DateTime.fromJSDate(date).setZone(TZ).toFormat(dateFormat);
};

export const getClientIp = (req: Request): string => {
  const forwarded = req.headers['x-forwarded-for'];
  const ip = Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0];
  return ip || req.ip || req.socket.remoteAddress || '';
};

export const parseBoolean = (value: any): boolean | undefined => {
  if (value === undefined) return undefined;
  if (value === 'true' || value === true) return true;
  if (value === 'false' || value === false) return false;
  return undefined;
};

export async function resolveUniqueSlug(
  baseSlug: string,
  isTaken: (slug: string) => Promise<boolean>,
): Promise<string> {
  if (!baseSlug) return '';

  if (!(await isTaken(baseSlug))) {
    return baseSlug;
  }

  for (let suffix = 1; suffix < Number.MAX_SAFE_INTEGER; suffix++) {
    const candidate = `${baseSlug}-${suffix}`;
    if (!(await isTaken(candidate))) {
      return candidate;
    }
  }

  throw new Error('Unable to generate a unique slug');
}

export function slugify(input: string): string {
  if (!input) return '';

  return (
    input
      // Convert to string
      .toString()

      // Decode common HTML entities
      .replace(/&amp;/g, 'and')

      // Normalize unicode (é → e, ñ → n)
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')

      // Replace & with 'and'
      .replace(/&/g, 'and')

      // Remove invalid characters
      .replace(/[^\w\s-]/g, '')

      // Replace whitespace with dash
      .replace(/\s+/g, '-')

      // Replace multiple dashes with single dash
      .replace(/--+/g, '-')

      // Trim dashes from start & end
      .replace(/^-+|-+$/g, '')

      // Lowercase
      .toLowerCase()
  );
}

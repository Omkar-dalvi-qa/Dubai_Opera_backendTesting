import { Prisma } from '@prisma/client';

import { prisma } from '../../../config/prisma';
import { GetAllLocationsParams, LocationPayload, UpdateLocationPayload } from './location.types';

function toDecimal(value: string | number | null | undefined) {
  if (value === undefined || value === null || value === '') {
    return null;
  }

  return new Prisma.Decimal(typeof value === 'string' ? value : value.toString());
}

export class LocationService {
  async getAllLocations(params: GetAllLocationsParams) {
    const { page, limit, search, is_all, sortBy, sortOrder, business_unit_id } = params;

    const skip = (Number(page) - 1) * Number(limit);
    const take = Number(limit);

    const whereClause: Prisma.locationWhereInput = {
      is_deleted: false,
      ...(is_all ? {} : { is_active: true }),
    };

    if (business_unit_id) {
      whereClause.business_unit_id = business_unit_id;
    }

    if (search) {
      whereClause.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
        { city: { contains: search, mode: 'insensitive' } },
        { country: { contains: search, mode: 'insensitive' } },
      ];
    }

    const orderableFields = ['created_at', 'updated_at', 'name', 'code'] as const;
    const sortField = orderableFields.includes(sortBy as (typeof orderableFields)[number])
      ? sortBy
      : 'created_at';

    const [locations, total] = await prisma.$transaction([
      prisma.location.findMany({
        skip,
        take,
        where: whereClause,
        orderBy: {
          [sortField]: sortOrder,
        },
      }),
      prisma.location.count({ where: whereClause }),
    ]);

    return {
      locations,
      total,
    };
  }

  async getLocationById(id: string) {
    const location = await prisma.location.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!location) {
      throw new Error('Location not found');
    }

    return location;
  }

  async createLocation(payload: LocationPayload) {
    const {
      business_unit_id,
      name,
      code,
      city,
      country,
      timezone,
      latitude,
      longitude,
      is_active = true,
    } = payload;

    const businessUnit = await prisma.business_unit.findFirst({
      where: {
        id: business_unit_id,
        is_deleted: false,
      },
    });

    if (!businessUnit) {
      throw new Error('Business unit not found');
    }

    if (code) {
      const duplicateCode = await prisma.location.findFirst({
        where: {
          business_unit_id,
          code,
          is_deleted: false,
        },
      });

      if (duplicateCode) {
        throw new Error('Location code already exists for this business unit');
      }
    }

    const duplicateName = await prisma.location.findFirst({
      where: {
        business_unit_id,
        name,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error('Location name already exists for this business unit');
    }

    const location = await prisma.location.create({
      data: {
        business_unit_id,
        name,
        code: code ?? null,
        city: city ?? null,
        country: country ?? null,
        timezone: timezone ?? null,
        latitude: toDecimal(latitude),
        longitude: toDecimal(longitude),
        is_active: is_active,
        is_deleted: false,
      },
    });

    return location;
  }

  async updateLocation(id: string, payload: UpdateLocationPayload) {
    const existingLocation = await prisma.location.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingLocation) {
      throw new Error('Location not found');
    }

    const nextBusinessUnitId = payload.business_unit_id ?? existingLocation.business_unit_id;
    const nextName = payload.name ?? existingLocation.name;
    const nextCode = payload.code ?? existingLocation.code ?? undefined;

    const businessUnit = await prisma.business_unit.findFirst({
      where: {
        id: nextBusinessUnitId,
        is_deleted: false,
      },
    });

    if (!businessUnit) {
      throw new Error('Business unit not found');
    }

    if (nextCode) {
      const duplicateCode = await prisma.location.findFirst({
        where: {
          id: { not: id },
          business_unit_id: nextBusinessUnitId,
          code: nextCode,
          is_deleted: false,
        },
      });

      if (duplicateCode) {
        throw new Error('Location code already exists for this business unit');
      }
    }

    const duplicateName = await prisma.location.findFirst({
      where: {
        id: { not: id },
        business_unit_id: nextBusinessUnitId,
        name: nextName,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error('Location name already exists for this business unit');
    }

    const updateData: Prisma.locationUpdateInput = {};

    if (payload.business_unit_id !== undefined) {
      // updateData.business_unit_id = payload.business_unit_id;
    }
    if (payload.name !== undefined) {
      updateData.name = payload.name;
    }
    if (payload.code !== undefined) {
      updateData.code = payload.code ?? null;
    }
    if (payload.city !== undefined) {
      updateData.city = payload.city ?? null;
    }
    if (payload.country !== undefined) {
      updateData.country = payload.country ?? null;
    }
    if (payload.timezone !== undefined) {
      updateData.timezone = payload.timezone ?? null;
    }
    if (payload.latitude !== undefined) {
      updateData.latitude = toDecimal(payload.latitude);
    }
    if (payload.longitude !== undefined) {
      updateData.longitude = toDecimal(payload.longitude);
    }
    if (payload.is_active !== undefined) {
      updateData.is_active = payload.is_active;
    }

    const updatedLocation = await prisma.location.update({
      where: { id },
      data: updateData,
    });

    return updatedLocation;
  }

  async deleteLocation(id: string) {
    const existingLocation = await prisma.location.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingLocation) {
      throw new Error('Location not found');
    }

    const deletedLocation = await prisma.location.update({
      where: { id },
      data: {
        is_deleted: true,
        is_active: false,
      },
    });

    return deletedLocation;
  }
}

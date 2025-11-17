import { Prisma } from '@prisma/client';

import { prisma } from '../../../config/prisma';
import { GetAllSubLocationsParams, SubLocationPayload, UpdateSubLocationPayload } from './sub-location.types';

export class SubLocationService {
  async getAllSubLocations(params: GetAllSubLocationsParams) {
    const { page, limit, search, is_all, sortBy, sortOrder, location_id } = params;

    const skip = (Number(page) - 1) * Number(limit);
    const take = Number(limit);

    const whereClause: Prisma.sub_locationWhereInput = {
      is_deleted: false,
      ...(is_all ? {} : { is_active: true }),
    };

    if (location_id) {
      whereClause.location_id = location_id;
    }

    if (search) {
      whereClause.OR = [
        { name: { contains: search, mode: 'insensitive' } },
      ];
    }

    const orderableFields = ['created_at', 'updated_at', 'name'] as const;
    const sortField = orderableFields.includes(sortBy as (typeof orderableFields)[number])
      ? sortBy
      : 'created_at';

    const [subLocations, total] = await prisma.$transaction([
      prisma.sub_location.findMany({
        skip,
        take,
        where: whereClause,
        orderBy: {
          [sortField]: sortOrder,
        },
      }),
      prisma.sub_location.count({ where: whereClause }),
    ]);

    return {
      subLocations,
      total,
    };
  }

  async getSubLocationById(id: string) {
    const subLocation = await prisma.sub_location.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!subLocation) {
      throw new Error('Sub location not found');
    }

    return subLocation;
  }

  async createSubLocation(payload: SubLocationPayload) {
    const {
      location_id,
      name,
      is_active = true,
    } = payload;

    const location = await prisma.location.findFirst({
      where: {
        id: location_id,
        is_deleted: false,
      },
    });

    if (!location) {
      throw new Error('Location not found');
    }

    const duplicateName = await prisma.sub_location.findFirst({
      where: {
        location_id,
        name,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error('Sub location name already exists for this location');
    }

    const subLocation = await prisma.sub_location.create({
      data: {
        location_id,
        name,
        is_active: is_active,
        is_deleted: false,
      },
    });

    return subLocation;
  }

  async updateSubLocation(id: string, payload: UpdateSubLocationPayload) {
    const existingSubLocation = await prisma.sub_location.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingSubLocation) {
      throw new Error('Sub location not found');
    }

    const nextLocationId = payload.location_id ?? existingSubLocation.location_id;
    const nextName = payload.name ?? existingSubLocation.name;

    const location = await prisma.location.findFirst({
      where: {
        id: nextLocationId,
        is_deleted: false,
      },
    });

    if (!location) {
      throw new Error('Location not found');
    }

    const duplicateName = await prisma.sub_location.findFirst({
      where: {
        id: { not: id },
        location_id: nextLocationId,
        name: nextName,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error('Sub location name already exists for this location');
    }

    const updateData: Prisma.sub_locationUpdateInput = {};

    if (payload.location_id !== undefined) {
      updateData.location_id = payload.location_id;
    }
    if (payload.name !== undefined) {
      updateData.name = payload.name;
    }
    if (payload.is_active !== undefined) {
      updateData.is_active = payload.is_active;
    }

    const updatedSubLocation = await prisma.sub_location.update({
      where: { id },
      data: updateData,
    });

    return updatedSubLocation;
  }

  async deleteSubLocation(id: string) {
    const existingSubLocation = await prisma.sub_location.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingSubLocation) {
      throw new Error('Sub location not found');
    }

    const deletedSubLocation = await prisma.sub_location.update({
      where: { id },
      data: {
        is_deleted: true,
        is_active: false,
      },
    });

    return deletedSubLocation;
  }
}


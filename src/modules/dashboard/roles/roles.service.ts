import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { prisma } from '../../../config/prisma';
import { GetAllRolesParams, RolePayload, UpdateRolePayload } from './roles.types';

export class RolesService {
  async getAllRoles(params: GetAllRolesParams, user: AuthenticatedRequest['user']) {
    const { page, limit, search, is_all, sortBy, sortOrder } = params;

    const organizationId = user.organization.id;
    const businessUnitId = user.business_unit.id;
    // const roleId = user.role.id;

    const skip = (Number(page) - 1) * Number(limit);
    const take = Number(limit);

    const whereClause: any = {
      is_deleted: false,
      organization_id: organizationId,
      ...(businessUnitId
        ? {
            business_unit_role_mapper: {
              some: {
                business_unit_id: businessUnitId,
                organization_id: organizationId,
              },
            },
          }
        : {}),
      ...(is_all ? {} : { is_active: true }),
    };

    if (search) {
      whereClause.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    const orderableFields = ['created_at', 'updated_at', 'name'] as const;
    const sortField = orderableFields.includes(sortBy as (typeof orderableFields)[number])
      ? sortBy
      : 'created_at';

    const [roles, total] = await prisma.$transaction([
      prisma.roles.findMany({
        skip,
        take,
        where: whereClause,
        orderBy: {
          [sortField]: sortOrder,
        },
      }),
      prisma.roles.count({ where: whereClause }),
    ]);

    return {
      roles,
      total,
    };
  }

  async getRoleById(id: string) {
    const role = await prisma.roles.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!role) {
      throw new Error('Role not found');
    }

    return role;
  }

  async createRole(payload: RolePayload) {
    const { organization_id, name, description, is_active = true } = payload;
    const organizationIdValue = organization_id ?? null;

    const duplicateRole = await prisma.roles.findFirst({
      where: {
        organization_id: organizationIdValue,
        name,
        is_deleted: false,
      },
    });

    if (duplicateRole) {
      throw new Error('Role already exists');
    }

    const newRole = await prisma.roles.create({
      data: {
        organization_id: organizationIdValue,
        name,
        description: description ?? null,
        is_active,
        is_deleted: false,
      },
    });

    return newRole;
  }

  async updateRole(id: string, payload: UpdateRolePayload) {
    const existingRole = await prisma.roles.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingRole) {
      throw new Error('Role not found');
    }

    const nextOrganizationId =
      payload.organization_id !== undefined
        ? (payload.organization_id ?? null)
        : existingRole.organization_id;
    const nextName = payload.name ?? existingRole.name;

    const duplicateRole = await prisma.roles.findFirst({
      where: {
        id: { not: id },
        organization_id: nextOrganizationId,
        name: nextName,
        is_deleted: false,
      },
    });

    if (duplicateRole) {
      throw new Error('Role with the same name already exists');
    }

    const updateData: any = {};

    if (payload.organization_id !== undefined) {
      updateData.organization_id = payload.organization_id ?? null;
    }

    if (payload.name !== undefined) {
      updateData.name = payload.name;
    }

    if (payload.description !== undefined) {
      updateData.description = payload.description ?? null;
    }

    if (payload.is_active !== undefined) {
      updateData.is_active = payload.is_active;
    }

    const updatedRole = await prisma.roles.update({
      where: { id },
      data: updateData,
    });

    return updatedRole;
  }

  async deleteRole(id: string) {
    const existingRole = await prisma.roles.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingRole) {
      throw new Error('Role not found');
    }

    const deletedRole = await prisma.roles.update({
      where: { id },
      data: {
        is_deleted: true,
        is_active: false,
      },
    });

    return deletedRole;
  }
}

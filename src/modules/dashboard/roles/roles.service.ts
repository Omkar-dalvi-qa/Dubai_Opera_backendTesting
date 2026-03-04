import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { prisma } from '../../../config/prisma';
import { GetAllRolesParams, RolePayload, UpdateRolePayload } from './roles.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { isBusinessUnitUser, isLocationUser, isSubLocationUser } from '@/utils/commonFunctions';

export class RolesService {
  async getAllRoles(params: GetAllRolesParams, user: AuthenticatedRequest['user']) {
    const { page, limit, search, sort, is_all, is_limited, business_unit_id, is_active } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { organization, business_unit } = user.data_scope;

    if (!organization) {
      throw new Error('The user is not assigned to any organization');
    }

    if (business_unit_id && !business_unit.includes(business_unit_id)) {
      throw new Error('Business unit was not found');
    }

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: { search, sort, is_active },
      searchFields: [{ field: 'name' }, { field: 'description' }],
      filterFields: [{ key: 'is_active', field: 'is_active', type: 'boolean' }],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'is_active', field: 'is_active' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.roles,
    });

    if (is_all === true) {
      queryWhere.AND.push({ is_active: true });
    }

    const where = {
      ...queryWhere,
      is_deleted: false,
      organization_id: organization,
      name: { not: 'superadmin' },
      ...(isBusinessUnitUser(user.data_scope)
        ? {
            business_unit_role_mapper: {
              some: {
                business_unit_id: business_unit_id ? business_unit_id : { in: business_unit },
              },
            },
          }
        : {}),
      ...(isLocationUser(user.data_scope) ? { role_id: { in: ['__NO_VALUE__'] } } : {}),
      ...(isSubLocationUser(user.data_scope) ? { role_id: { in: ['__NO_VALUE__'] } } : {}),
    };

    const selectFields = is_limited
      ? {
          id: true,
          name: true,
        }
      : {
          id: true,
          name: true,
          description: true,
          organization_id: true,
          is_active: true,
          created_at: true,
          updated_at: true,
        };

    const [roles, total] = await Promise.all([
      prisma.roles.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.roles.count({ where }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Roles',
        key: 'roles',
        isCustomComponent: true,
        componentName: 'RoleListing',
        showSearch: true,
        showAdd: true,
        addType: 'page', // drawer,modal,page
        showDateRangeFilter: false,

        filterBy: [
          {
            key: 'is_active',
            label: 'Status',
            type: 'boolean',
            options: [
              {
                label: 'Active',
                value: true,
              },
              {
                label: 'Inactive',
                value: false,
              },
            ],
          },
        ],
      },
      tableHeader: [
        {
          key: 'name',
          title: 'Name',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'description',
          title: 'Description',
          type: 'text',
          width: 200,
          sortable: false,
        },
        {
          key: 'is_active',
          title: 'Active',
          type: 'boolean',
          width: 150,
          sortable: true,
        },
      ],
      data: roles,
    };

    return { roles: dataToSend, total };
  }

  async getRoleById(id: number) {
    const roleData = await prisma.roles.findFirst({
      where: { id, is_deleted: false },
      include: {
        business_unit_role_mapper: {
          where: {
            is_deleted: false,
            is_active: true,
          },
          include: {
            business_unit: {
              where: {
                is_deleted: false,
                is_active: true,
              },
            },
            role_menu_access: {
              where: {
                is_deleted: false,
                is_active: true,
              },
              include: {
                menu: {
                  select: {
                    id: true,
                    path: true,
                    label: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!roleData) {
      throw new Error('Role was not found');
    }

    // Create an array of objects with business_unit name and permissions
    const business_units = roleData.business_unit_role_mapper
      .filter(mapper => mapper.business_unit)
      .map(mapper => {
      const permissions = mapper.role_menu_access.map(access => ({
        menu_id: access.menu_id,
        menu_path: access.menu.path,
        menu_label: access.menu.label,
        is_allowed: access.is_allowed,
        can_read: access.can_read,
        can_create: access.can_create,
        can_update: access.can_update,
        can_delete: access.can_delete,
      }));

      return {
        id: mapper.business_unit?.id || null,
        name: mapper.business_unit?.name || null,
        permissions: permissions,
      };
    });

    const role = {
      id: roleData.id,
      name: roleData.name,
      description: roleData.description,
      is_active: roleData.is_active,
      created_at: roleData.created_at,
      updated_at: roleData.updated_at,
      business_units: business_units,
    };

    return role;
  }

  async createRole(payload: RolePayload, organization_id: number) {
    const { name, description, is_active = true } = payload;

    if (!organization_id) {
      throw new Error('No organization is assigned to the user');
    }

    const duplicateRole = await prisma.roles.findFirst({
      where: {
        organization_id: organization_id,
        name,
        is_deleted: false,
      },
    });

    if (duplicateRole) {
      throw new Error('A role with this name already exists');
    }

    const newRole = await prisma.roles.create({
      data: {
        organization_id: organization_id,
        name,
        description: description ?? null,
        is_active,
        is_deleted: false,
      },
    });

    return newRole;
  }

  async updateRole(id: number, payload: UpdateRolePayload, organization_id: number) {
    if (!organization_id) {
      throw new Error('No organization is assigned to the user');
    }

    const existingRole = await prisma.roles.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingRole) {
      throw new Error('Role was not found');
    }

    const nextName = payload.name ?? existingRole.name;

    const duplicateRole = await prisma.roles.findFirst({
      where: {
        id: { not: id },
        organization_id: organization_id,
        name: nextName,
        is_deleted: false,
      },
    });

    if (duplicateRole) {
      throw new Error('A role with this name already exists');
    }

    const updateData: any = {};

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

  async deleteRole(id: number, organization_id: number) {
    if (!organization_id) {
      throw new Error('No organization is assigned to the user');
    }

    const existingRole = await prisma.roles.findFirst({
      where: {
        id,
        is_deleted: false,
        organization_id: organization_id,
      },
    });

    if (!existingRole) {
      throw new Error('Role was not found');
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

  async deleteRoleBulk(ids: number[], organization_id: number) {
    if (!organization_id) {
      throw new Error('No organization is assigned to the user');
    }
    if (!ids.length) {
      return { count: 0 };
    }

    const existing = await prisma.roles.findMany({
      where: {
        id: { in: ids },
        is_deleted: false,
        organization_id,
        name: { not: 'superadmin' },
      },
      select: { id: true },
    });

    const existingIds = existing.map((r) => r.id);
    let count = 0;

    for (const row of existing) {
      await prisma.roles.update({
        where: { id: row.id },
        data: { is_deleted: true, is_active: false },
      });
      count += 1;
    }

    return { count, deletedIds: existingIds };
  }
}

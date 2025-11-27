import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { prisma } from '../../../config/prisma';
import { GetAllRolesParams, RolePayload, UpdateRolePayload } from './roles.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class RolesService {
  async getAllRoles(params: GetAllRolesParams, user: AuthenticatedRequest['user']) {
    const { page, limit, search, sort, is_all, is_limited, business_unit_id } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { organization, business_unit } = user.data_scope;

    if (!organization) {
      throw new Error('User is not assigned to any organization');
    }

    if (business_unit_id && !business_unit.includes(business_unit_id)) {
      throw new Error('Business unit not found');
    }

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: { search, sort },
      searchFields: [{ field: 'name' }, { field: 'description' }],
      filterFields: [{ key: 'is_active', field: 'is_active', type: 'boolean' }],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.roles,
    });

    const where = {
      ...queryWhere,
      is_deleted: false,
      organization_id: organization,
      ...(business_unit.length > 0
        ? {
            business_unit_role_mapper: {
              some: {
                business_unit_id: business_unit_id ? business_unit_id : { in: business_unit },
                organization_id: organization,
              },
            },
          }
        : {}),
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
            label: 'Active',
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
        {
          key: 'created_at',
          title: 'Created At',
          type: 'date',
          width: 150,
          sortable: true,
        },
        {
          key: 'updated_at',
          title: 'Updated At',
          type: 'date',
          width: 150,
          sortable: true,
        },
      ],
      data: roles,
    };

    return { roles: dataToSend, total };
  }

  async getRoleById(id: string) {
    let role = {};
    if (id !== 'new') {
      const roleData = await prisma.roles.findFirst({
        where: { id, is_deleted: false },
      });

      if (!roleData) {
        throw new Error('Role not found');
      }

      role = {
        name: roleData.name,
        description: roleData.description,
        is_active: roleData.is_active,
      };
    }

    // const dataToSend = {
    //   pageHeader: {
    //     title: 'Role',
    //     key: 'role',
    //   },
    //   formLayout: {
    //     type: 'grid',
    //     columns: 2,
    //   },
    //   formFields: [
    //     {
    //       key: 'name',
    //       label: 'Name',
    //       type: 'text',
    //       required: true,
    //       placeholder: 'Admin',
    //     },
    //     {
    //       key: 'description',
    //       label: 'Description',
    //       type: 'textarea',
    //       required: false,
    //       placeholder: 'Manages user permissions and system settings',
    //     },
    //     {
    //       key: 'is_active',
    //       label: 'Status',
    //       type: 'switch',
    //       required: true,
    //     },
    //   ],
    //   values: role,
    // };

    return role;
  }

  async createRole(payload: RolePayload, organization_id: string) {
    const { name, description, is_active = true } = payload;

    if (!organization_id) {
      throw new Error('Organization is not assigned to the user');
    }

    const duplicateRole = await prisma.roles.findFirst({
      where: {
        organization_id: organization_id,
        name,
        is_deleted: false,
      },
    });

    if (duplicateRole) {
      throw new Error('Role already exists');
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

  async updateRole(id: string, payload: UpdateRolePayload, organization_id: string) {
    if (!organization_id) {
      throw new Error('Organization is not assigned to the user');
    }

    const existingRole = await prisma.roles.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingRole) {
      throw new Error('Role not found');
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
      throw new Error('Role with the same name already exists');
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

  async deleteRole(id: string, organization_id: string) {
    if (!organization_id) {
      throw new Error('Organization is not assigned to the user');
    }

    const existingRole = await prisma.roles.findFirst({
      where: {
        id,
        is_deleted: false,
        organization_id: organization_id,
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

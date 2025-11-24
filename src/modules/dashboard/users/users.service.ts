import { Prisma } from '@prisma/client';
import { CreateUserPayload, UpdateUserPayload } from './users.types';
import { prisma } from '../../../config/prisma';
import bcrypt from 'bcryptjs';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class UsersService {
  userWithoutPassword = {
    id: true,
    username: true,
    email: true,
    mobile: true,
    first_name: true,
    last_name: true,
    organization_id: true,
    is_active: true,
    created_at: true,
    updated_at: true,
    role: true,
    role_id: true,
  };

  async getAllUsers(query: any) {
    const { skip, take } = getPaginationOptions(query, 10);

    const { where, orderBy } = buildPrismaQuery({
      query,
      searchFields: [
        { field: 'username' },
        { field: 'email' },
        { field: 'mobile' },
        { field: 'first_name' },
        { field: 'last_name' },
      ],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'organization_id', field: 'organization_id', type: 'string' },
        { key: 'created_at_min', field: 'created_at', type: 'date' },
        { key: 'created_at_max', field: 'created_at', type: 'date' },
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'username', field: 'username' },
        { key: 'email', field: 'email' },
        { key: 'mobile', field: 'mobile' },
        { key: 'first_name', field: 'first_name' },
        { key: 'last_name', field: 'last_name' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.users,
    });

    const isLimited = query.is_limited === 'true' || query.is_limited === true;
    const selectFields = isLimited
      ? {
          id: true,
          username: true,
        }
      : this.userWithoutPassword;

    const [users, total] = await Promise.all([
      prisma.users.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.users.count({ where }),
    ]);

    const safeUsers = users.map((u: any) => {
      const { password_hash, ...rest } = u;
      return rest;
    });

    const dataToSend = {
      pageHeader: {
        title: 'Users',
        key: 'users',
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
          key: 'username',
          title: 'Username',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'email',
          title: 'Email',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'mobile',
          title: 'Mobile',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'first_name',
          title: 'First Name',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'last_name',
          title: 'Last Name',
          type: 'text',
          width: 150,
          sortable: true,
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
      data: safeUsers,
    };

    return { users: dataToSend, total };
  }

  async getUserById(id: string) {
    let user = {};

    if (id !== 'new') {
      const userData = await prisma.users.findFirst({
        where: { id, is_deleted: false },
        select: {
          ...this.userWithoutPassword,
          userBusinessUnitMaps: {
            select: {
              business_unit_id: true,
            },
          },
        },
      });

      if (!userData) {
        throw new Error('User not found');
      }

      user = {
        ...userData,
        business_unit_id: userData.userBusinessUnitMaps.map(bu => bu.business_unit_id),
      };
    }

    const roleOptions = await prisma.roles.findMany({
      where: { is_deleted: false, is_active: true },
      select: { id: true, name: true },
    });

    const businessUnitOptions = await prisma.business_unit.findMany({
      where: { is_deleted: false, is_active: true },
      select: { id: true, name: true },
    });

    const dataToSend = {
      pageHeader: {
        title: 'User',
        key: 'user',
      },
      formFields: [
        {
          key: 'username',
          label: 'Username',
          type: 'text',
          required: true,
        },
        {
          key: 'email',
          label: 'Email',
          type: 'email',
          required: true,
        },
        {
          key: 'mobile',
          label: 'Mobile',
          type: 'text',
          required: true,
        },
        {
          key: 'first_name',
          label: 'First Name',
          type: 'text',
          required: true,
        },
        {
          key: 'last_name',
          label: 'Last Name',
          type: 'text',
          required: true,
        },
        {
          key: 'role_id',
          label: 'Role',
          type: 'select',
          required: true,
          options: roleOptions.map(role => ({
            label: role.name,
            value: role.id,
          })),
        },
        {
          key: 'business_unit_id',
          label: 'Business Unit',
          type: 'multi-select',
          required: true,
          options: businessUnitOptions.map(bu => ({
            label: bu.name,
            value: bu.id,
          })),
        },
        {
          key: 'password',
          label: 'Password',
          type: 'password',
          required: true,
        },
        {
          key: 'password_confirm',
          label: 'Confirm Password',
          type: 'password',
          required: true,
        },
        {
          key: 'is_active',
          label: 'Status',
          type: 'switch',
          required: true,
        },
      ],
      values: user,
    };

    return dataToSend;
  }

  async createUser(payload: CreateUserPayload, organization_id: string) {
    if (!organization_id) {
      throw new Error('Organization is not assigned to the user');
    }

    const {
      role_id,
      username,
      email,
      mobile,
      first_name,
      last_name,
      password,
      password_confirm,
      is_verified,
      is_active,
      meta,
      business_unit_id,
    } = payload;

    if (password !== password_confirm) {
      throw new Error('Passwords do not match');
    }

    const existingUser = await prisma.users.findFirst({
      where: {
        username,
        is_deleted: false,
      },
    });

    if (existingUser) {
      throw new Error('User already exists');
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const createData: any = {
      organization_id: organization_id,
      role_id,
      username,
      email,
      mobile,
      first_name,
      last_name,
      password_hash: hashedPassword,
      is_verified: is_verified ?? false,
      is_active: is_active ?? true,
      userBusinessUnitMaps: {
        create:
          business_unit_id?.map(bu => ({
            organization_id: organization_id,
            business_unit_id: bu,
          })) ?? [],
      },
    };

    if (meta !== undefined) {
      createData.meta = meta ?? Prisma.JsonNull;
    }

    const newUser = await prisma.users.create({
      data: createData,
      select: this.userWithoutPassword,
    });

    return newUser;
  }

  async updateUser(id: string, payload: UpdateUserPayload, organization_id: string) {
    if (!organization_id) {
      throw new Error('Organization is not assigned to the user');
    }

    const {
      password,
      password_confirm,
      role_id,
      username,
      email,
      mobile,
      first_name,
      last_name,
      is_verified,
      is_active,
      meta,
      business_unit_id,
    } = payload;

    if (password !== undefined && password !== password_confirm) {
      throw new Error('Passwords do not match');
    }

    const existingUser = await prisma.users.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingUser) {
      throw new Error('User not found');
    }

    if (username && username !== existingUser.username) {
      const duplicateUsername = await prisma.users.findFirst({
        where: {
          id: { not: id },
          username,
          is_deleted: false,
        },
      });

      if (duplicateUsername) {
        throw new Error('User with the same username already exists');
      }
    }

    const updateData: any = {};

    if (role_id !== undefined) {
      updateData.role_id = role_id;
    }

    if (username !== undefined) {
      updateData.username = username;
    }

    if (email !== undefined) {
      updateData.email = email;
    }

    if (mobile !== undefined) {
      updateData.mobile = mobile;
    }

    if (first_name !== undefined) {
      updateData.first_name = first_name;
    }

    if (last_name !== undefined) {
      updateData.last_name = last_name;
    }

    if (password !== undefined) {
      updateData.password_hash = await bcrypt.hash(password, 10);
    }

    if (is_verified !== undefined) {
      updateData.is_verified = is_verified;
    }

    if (is_active !== undefined) {
      updateData.is_active = is_active;
    }

    if (meta !== undefined) {
      updateData.meta = meta ?? Prisma.JsonNull;
    }

    if (business_unit_id !== undefined) {
      updateData.userBusinessUnitMaps = {
        deleteMany: {},
        create:
          business_unit_id?.map(bu => ({
            organization_id: organization_id,
            business_unit_id: bu,
          })) ?? [],
      };
    }
    const updatedUser = await prisma.users.update({
      where: { id },
      data: updateData,
    });

    const { password_hash, ...userResponse } = updatedUser;

    return userResponse;
  }

  async deleteUser(id: string, organization_id: string) {
    if (!organization_id) {
      throw new Error('Organization is not assigned to the user');
    }

    const existingUser = await prisma.users.findFirst({
      where: { id, is_deleted: false },
    });

    if (!existingUser) {
      throw new Error('User not found');
    }

    const deletedUser = await prisma.users.update({
      where: { id },
      data: { is_deleted: true, is_active: false, organization_id: organization_id },
    });

    const { password_hash, ...userResponse } = deletedUser;

    return userResponse;
  }
}

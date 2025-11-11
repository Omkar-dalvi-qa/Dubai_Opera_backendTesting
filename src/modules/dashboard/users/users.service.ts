import { Prisma } from '@prisma/client';
import { GetAllUsersParams, CreateUserPayload, UpdateUserPayload } from './users.types';
import { prisma } from '../../../config/prisma';
import bcrypt from 'bcryptjs';

export class UsersService {
  async getAllUsers(params: GetAllUsersParams) {
    const { page, limit, search, is_all, sortBy, sortOrder } = params;
    const skip = (Number(page) - 1) * Number(limit);
    const take = Number(limit);

    const whereClause: any = {
      is_deleted: false,
      ...(is_all ? {} : { is_active: true }),
    };

    if (search) {
      whereClause['OR'] = [
        { username: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { mobile: { contains: search, mode: 'insensitive' } },
        { first_name: { contains: search, mode: 'insensitive' } },
        { last_name: { contains: search, mode: 'insensitive' } },
      ];
    }

    const orderableFields = ['created_at', 'updated_at', 'username', 'email', 'first_name', 'last_name'] as const;
    const sortField = orderableFields.includes(sortBy as (typeof orderableFields)[number]) ? sortBy : 'created_at';

    const [users, total] = await prisma.$transaction([
      prisma.users.findMany({
        skip,
        take,
        where: whereClause,
        orderBy: { [sortField]: sortOrder },
      }),
      prisma.users.count({ where: whereClause }),
    ]);

    return {
      users,
      total,
    };
  }

  async getUserById(id: string) {
    const user = await prisma.users.findFirst({
      where: { id, is_deleted: false },
    });

    if (!user) {
      throw new Error('User not found');
    }

    const { password_hash, ...userResponse } = user;

    return {
      ...userResponse,
    };
  }

  async createUser(payload: CreateUserPayload) {
    const {
      organization_id,
      business_unit_id,
      location_id,
      sub_location_id,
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
      organization_id,
      business_unit_id: business_unit_id ?? null,
      location_id: location_id ?? null,
      sub_location_id: sub_location_id ?? null,
      role_id,
      username,
      email,
      mobile,
      first_name,
      last_name,
      password_hash: hashedPassword,
      is_verified: is_verified ?? false,
      is_active: is_active ?? true,
      is_deleted: false,
    };

    if (meta !== undefined) {
      createData.meta = meta ?? Prisma.JsonNull;
    }

    const newUser = await prisma.users.create({
      data: createData,
    });

    const { password_hash, ...userResponse } = newUser;

    return userResponse;
  }

  async updateUser(id: string, payload: UpdateUserPayload) {
    const {
      password,
      password_confirm,
      organization_id,
      business_unit_id,
      location_id,
      sub_location_id,
      role_id,
      username,
      email,
      mobile,
      first_name,
      last_name,
      is_verified,
      is_active,
      meta,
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

    if (organization_id !== undefined) {
      updateData.organization_id = organization_id;
    }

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

    if (business_unit_id !== undefined) {
      updateData.business_unit_id = business_unit_id ?? null;
    }

    if (location_id !== undefined) {
      updateData.location_id = location_id ?? null;
    }

    if (sub_location_id !== undefined) {
      updateData.sub_location_id = sub_location_id ?? null;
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

    const updatedUser = await prisma.users.update({
      where: { id },
      data: updateData,
    });

    const { password_hash, ...userResponse } = updatedUser;

    return userResponse;
  }

  async deleteUser(id: string) {
    const existingUser = await prisma.users.findFirst({
      where: { id, is_deleted: false },
    });

    if (!existingUser) {
      throw new Error('User not found');
    }

    const deletedUser = await prisma.users.update({
      where: { id },
      data: { is_deleted: true, is_active: false },
    });

    const { password_hash, ...userResponse } = deletedUser;

    return userResponse;
  }
}

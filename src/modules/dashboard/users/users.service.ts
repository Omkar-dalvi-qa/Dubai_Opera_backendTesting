import { GetAllUsersParams, User } from './users.types';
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

    const [users, total] = await prisma.$transaction([
      prisma.users.findMany({
        skip,
        take,
        where: whereClause,
        orderBy: { [sortBy as keyof typeof prisma.users.fields]: sortOrder },
      }),
      prisma.users.count({ where: whereClause }),
    ]);

    return {
      users,
      total,
    };
  }

  async getUserById(id: string) {
    const user = await prisma.users.findUnique({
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

  async createUser(user: User) {
    const {
      organization_id,
      business_unit_id,
      location_id,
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
    } = user;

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
    const newUser = await prisma.users.create({
      data: {
        organization_id,
        business_unit_id,
        location_id,
        role_id,
        username,
        email,
        mobile,
        first_name,
        last_name,
        password_hash: hashedPassword,
        is_verified,
        is_active,
        is_deleted: false,
      },
    });

    return newUser;
  }

  async updateUser(id: string, user: User) {
    const {
      password,
      password_confirm,
      organization_id,
      business_unit_id,
      location_id,
      role_id,
      username,
      email,
      mobile,
      first_name,
      last_name,
      is_verified,
      is_active,
    } = user;
    if (password !== password_confirm) {
      throw new Error('Passwords do not match');
    }

    const existingUser = await prisma.users.findFirst({
      where: {
        id,
        is_active: true,
        is_deleted: false,
      },
    });

    if (!existingUser) {
      throw new Error('User not found or is not active');
    }

    const hashedPassword = password ? await bcrypt.hash(password, 10) : existingUser.password_hash;

    const updatedUser = await prisma.users.update({
      where: { id },
      data: {
        organization_id,
        business_unit_id,
        location_id,
        role_id,
        username,
        email,
        mobile,
        first_name,
        last_name,
        password_hash: hashedPassword,
        is_verified,
        is_active,
      },
    });

    return updatedUser;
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

    return deletedUser;
  }
}

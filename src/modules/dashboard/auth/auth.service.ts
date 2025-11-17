import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

import { prisma } from '@/config/prisma';
import { config } from '@/config/env';
import { LoginPayload, LoginResponse } from './auth.types';

export class AuthService {
  async login(payload: LoginPayload): Promise<LoginResponse> {
    const { username, password } = payload;

    // Find user by username
    const user = await prisma.users.findFirst({
      where: {
        username,
        is_deleted: false,
      },
      select: {
        id: true,
        username: true,
        email: true,
        mobile: true,
        first_name: true,
        last_name: true,
        password_hash: true,
        is_active: true,
        is_verified: true,
        role: {
          select: {
            id: true,
            name: true,
          },
        },
        organization: {
          select: {
            id: true,
            name: true,
          },
        },
        business_unit: {
          select: {
            id: true,
            name: true,
          },
        },
        location: {
          select: {
            id: true,
            name: true,
          },
        },
        sub_location: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!user) {
      throw new Error('Invalid username or password');
    }

    // Check if user is active
    if (!user.is_active) {
      throw new Error('Account is inactive. Please contact administrator');
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
      throw new Error('Invalid username or password');
    }

    // Generate JWT token
    const secret = config.JWT.SECRET;
    const expiresIn = config.JWT.EXPIRES_IN;
    const token = jwt.sign(
      { id: user.id },
      secret,
      { expiresIn } as jwt.SignOptions
    );

    // Update last_login timestamp
    await prisma.users.update({
      where: { id: user.id },
      data: { last_login: new Date() },
    });

    // Remove password_hash from response
    const { password_hash, ...userResponse } = user;

    return {
      token,
      user: userResponse,
    };
  }
}


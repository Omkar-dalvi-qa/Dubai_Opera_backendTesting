import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';

import { prisma } from '@/config/prisma';
import { config } from '@/config/env';
import { secureLogger } from '@/config/logger';
import { capturePosthogException } from '@/services/posthog-logs.service';
import { emailService } from '@/utils/email.service';
import {
  LoginPayload,
  LoginResponse,
  ForgotPasswordPayload,
  ForgotPasswordResponse,
  ResetPasswordPayload,
  ResetPasswordResponse,
  UserProperty,
} from './auth.types';
import { UserDataScope } from '@/types';
import { checkUserDataScope } from '@/utils/commonFunctions';
// import { terminal_status } from '@prisma/client';

export class AuthService {
  async login(payload: LoginPayload): Promise<LoginResponse> {
    const identifier = String(payload.username ?? '').trim().toLowerCase();

    try {
    const { username, password } = payload;

    const lowerUsername = username.toLowerCase();

    const user = await prisma.users.findFirst({
      where: {
        username: lowerUsername,
        is_deleted: false,
        role: {
          name: 'scanner',
        },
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
        is_pos_user: true,
        is_instructor: true,
        is_super_admin: true,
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
            logo_url: true,
            currency_id: true,
            has_fnb: true,
            has_event: true,
            has_course: true,
            has_cashcard: true,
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

    // let terminal_id: number | null = null;

    // if (user.is_pos_user) {
    //   if (!terminal_code) {
    //     throw new Error('This terminal is not approved. Contact administrator');
    //   }
    //   const terminal = await prisma.terminal.findFirst({
    //     where: {
    //       code: terminal_code,
    //       is_deleted: false,
    //       status: terminal_status.APPROVED,
    //       is_active: true,
    //     },
    //   });
    //   if (!terminal) {
    //     throw new Error('This terminal is not approved. Contact administrator');
    //   }
    //   terminal_id = terminal.id;
    //   const userDataScope: UserDataScope | null = await checkUserDataScope(user.id);
    //   if (!userDataScope || userDataScope.business_unit.length === 0) {
    //     throw new Error('User is not assigned to any business unit');
    //   }
    // }

    // Generate JWT token
    const secret = config.JWT.SECRET;
    const expiresIn = config.JWT.EXPIRES_IN;
    const token = jwt.sign({ id: user.id }, secret, {
      expiresIn: expiresIn + 'd',
    } as jwt.SignOptions);

    // Update last_login timestamp
    await prisma.users.update({
      where: { id: user.id },
      data: { last_login: new Date() },
    });

    const userDataScope: UserDataScope | null = await checkUserDataScope(user.id);
    const properties = userDataScope?.properties ?? [];
    const firstProperty = properties[0] ?? null;

    await prisma.token.create({
      data: {
        organization_id: user.organization.id,
        token: token,
        user_id: user.id,
        expires_at: new Date(Date.now() + (expiresIn as unknown as number) * 24 * 60 * 60 * 1000),
        // terminal_id: terminal_id,
        currency_id: user.organization.currency_id,
      },
    });

    if (firstProperty) {
      await this.setUserActiveProperties(token, firstProperty as UserProperty);
    }

    // Remove password_hash from response
    const { password_hash, ...userResponse } = user;

    secureLogger.info(
      {
        type: 'auth_login_success',
        module: 'auth',
        operation: 'login',
        userId: user.id,
        role: user.role.name,
      },
      'Login successful',
    );

    return {
      token,
      user: {
        ...userResponse,
        is_pos_user: user.is_pos_user,
        is_super_admin: user.is_super_admin,
        properties: properties as UserProperty[],
      },
      mode: config.NODE_ENV,
    };
    } catch (error) {
      secureLogger.warn(
        {
          type: 'auth_login_failed',
          module: 'auth',
          operation: 'login',
          identifier,
        },
        'Login failed',
      );
      void capturePosthogException(error, {
        module: 'auth',
        source: 'auth.service',
        operation: 'login',
        identifier,
      });
      throw error;
    }
  }

  async forgotPassword(payload: ForgotPasswordPayload): Promise<ForgotPasswordResponse> {
    try {
    const { email_or_username } = payload;

    // Find user by email or username
    const user = await prisma.users.findFirst({
      where: {
        OR: [
          { email: email_or_username, is_deleted: false },
          { username: email_or_username, is_deleted: false },
        ],
      },
      select: {
        id: true,
        email: true,
        username: true,
        first_name: true,
        last_name: true,
        is_active: true,
      },
    });

    // Don't reveal if user exists or not (security best practice)
    if (!user) {
      return {
        message:
          'If an account exists with that email or username, a password reset link has been sent.',
      };
    }

    // Check if user is active
    if (!user.is_active) {
      throw new Error('Account is inactive. Please contact administrator');
    }

    // Check if user has an email
    if (!user.email) {
      throw new Error(
        'No email address is associated with this account. Please contact administrator',
      );
    }

    // Invalidate any existing reset tokens for this user
    await prisma.password_reset_token.updateMany({
      where: {
        user_id: user.id,
        is_used: false,
      },
      data: {
        is_used: true,
      },
    });

    // Generate reset token
    const resetToken = uuidv4();
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 1); // 1 hour expiration

    // Create reset token record
    await prisma.password_reset_token.create({
      data: {
        user_id: user.id,
        token: resetToken,
        expires_at: expiresAt,
      },
    });


    // Send password reset email
    const userName = user.first_name || user.username;
    await emailService.sendPasswordResetEmail(user.email, resetToken, userName);

    return {
      message:
        'If an account exists with that email or username, a password reset link has been sent.',
    };
    } catch (error) {
      void capturePosthogException(error, {
        module: 'auth',
        source: 'auth.service',
        operation: 'forgotPassword',
      });
      throw error;
    }
  }

  async resetPassword(payload: ResetPasswordPayload): Promise<ResetPasswordResponse> {
    try {
    const { token, password } = payload;

    // Find the reset token
    const resetTokenRecord = await prisma.password_reset_token.findUnique({
      where: {
        token,
      },
      include: {
        user: {
          select: {
            id: true,
            is_active: true,
            is_deleted: true,
          },
        },
      },
    });

    if (!resetTokenRecord) {
      throw new Error('Invalid or expired reset token');
    }

    // Check if token is already used
    if (resetTokenRecord.is_used) {
      throw new Error('This reset token has already been used');
    }

    // Check if token has expired
    if (new Date() > resetTokenRecord.expires_at) {
      throw new Error('Reset token has expired. Please request a new password reset');
    }

    // Check if user is active
    if (!resetTokenRecord.user.is_active) {
      throw new Error('Account is inactive. Please contact administrator');
    }

    // Check if user is deleted
    if (resetTokenRecord.user.is_deleted) {
      throw new Error('Account was not found');
    }

    // Hash the new password
    const passwordHash = await bcrypt.hash(password, config.BCRYPT_ROUNDS);

    // Update user password and mark token as used (transaction)
    await prisma.$transaction([
      prisma.users.update({
        where: {
          id: resetTokenRecord.user_id,
        },
        data: {
          password_hash: passwordHash,
        },
      }),
      prisma.password_reset_token.update({
        where: {
          id: resetTokenRecord.id,
        },
        data: {
          is_used: true,
        },
      }),
    ]);

    return {
      message: 'Password has been reset successfully. You can now login with your new password.',
    };
    } catch (error) {
      void capturePosthogException(error, {
        module: 'auth',
        source: 'auth.service',
        operation: 'resetPassword',
      });
      throw error;
    }
  }

  async logout(token: string): Promise<{ message: string }> {
    try {
    await prisma.token.updateMany({
      where: {
        token: token,
      },
      data: {
        is_deleted: true,
      },
    });

    return {
      message: 'Logged out successfully',
    };
    } catch (error) {
      void capturePosthogException(error, {
        module: 'auth',
        source: 'auth.service',
        operation: 'logout',
      });
      throw error;
    }
  }

  async setUserActiveProperties(
    token: string,
    payload: UserProperty,
  ): Promise<{ message: string }> {
    try {

    const tokenRecord = await prisma.token.findFirst({
      where: {
        token: token,
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        business_unit_id: true,
        location_id: true,
        sub_location_id: true,
      },
    });

    if (!tokenRecord) {
      throw new Error('Token was not found');
    }

    const existingCountry = await prisma.country.findFirst({
      where: {
        id: payload.country_id,
        is_deleted: false,
      },
      select: {
        id: true,
        currency_id: true,
      },
    });

    if (!existingCountry) {
      throw new Error('Country was not found');
    }

    switch (payload.user_type) {
      case 'business_unit': {
        await prisma.token.update({
          where: {
            id: tokenRecord?.id,
          },
          data: {
            business_unit_id: payload.id,
            location_id: null,
            sub_location_id: null,
            country_id: existingCountry.id,
            currency_id: existingCountry.currency_id,
          },
        });
        break;
      }

      case 'location': {
        const existingLocation = await prisma.location.findFirst({
          where: {
            id: payload.id,
            is_deleted: false,
          },
          select: {
            business_unit_id: true,
          },
        });

        if (!existingLocation) {
          throw new Error('Location was not found');
        }

        await prisma.token.update({
          where: {
            id: tokenRecord?.id,
          },
          data: {
            business_unit_id: existingLocation.business_unit_id,
            location_id: payload.id,
            sub_location_id: null,
            currency_id: existingCountry.currency_id,
            country_id: existingCountry.id,
          },
        });
        break;
      }
      case 'sub_location': {
        const existingSubLocation = await prisma.sub_location.findFirst({
          where: {
            id: payload.id,
            is_deleted: false,
          },
          select: {
            location_id: true,
            location: {
              select: {
                business_unit_id: true,
              },
            },
          },
        });

        if (!existingSubLocation) {
          throw new Error('Sub location was not found');
        }

        await prisma.token.update({
          where: {
            id: tokenRecord?.id,
          },
          data: {
            business_unit_id: existingSubLocation.location.business_unit_id,
            location_id: existingSubLocation.location_id,
            sub_location_id: payload.id,
            currency_id: existingCountry.currency_id,
            country_id: existingCountry.id,
          },
        });
        break;
      }
      default:
        throw new Error('This user type is not valid');
    }

    return {
      message: 'User active properties set successfully',
    };
    } catch (error) {
      void capturePosthogException(error, {
        module: 'auth',
        source: 'auth.service',
        operation: 'setUserActiveProperties',
      });
      throw error;
    }
  }
}

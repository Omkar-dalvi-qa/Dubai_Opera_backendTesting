import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '@/config/prisma';

export interface AuthenticatedRequest extends Request {
  user?: any;
}

export const verifyUserToken = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const authHeader = req.headers['authorization'];

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Authorization header missing or malformed' });
    }

    const token = authHeader.split(' ')[1];

    if (!token) {
      return res.unauthorized('Token missing');
    }

    // Verify and decode JWT
    const secret = process.env['JWT_SECRET'];
    if (!secret) throw new Error('JWT_SECRET not configured');

    const decoded = jwt.verify(token, secret);

    if (!decoded || typeof decoded !== 'object' || !('id' in decoded)) {
      return res.unauthorized('Invalid token payload');
    }

    const userId = decoded['id'];

    const user = await prisma.users.findFirst({
      where: { id: userId, is_active: true, is_deleted: false },
      select: {
        id: true,
        username: true,
        email: true,
        mobile: true,
        first_name: true,
        last_name: true,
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
      return res.unauthorized('User not found');
    }

    const userData = {
      id: user.id,
      username: user.username,
      email: user.email,
      mobile: user.mobile,
      first_name: user.first_name,
      last_name: user.last_name,
      role: user.role,
      organization: user.organization,
      business_unit: user.business_unit,
      location: user.location,
      sub_location: user.sub_location,
    };

    req.user = userData;

    next();
  } catch (error: any) {
    console.error('Auth Middleware Error:', error);
    return res.unauthorized(error?.message || 'Unauthorized');
  }
};

export const checkUserPermission = async (
  path: string,
  method: 'can_read' | 'can_delete' | 'can_update' | 'can_create',
) => {
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { user } = req;
      if (!user) {
        res.unauthorized('User not found');
      }

      const menu = await prisma.role_menu_access.findFirst({
        where: {
          role_id: user.role.id,
          menu: {
            path: path,
          },
          is_active: true,
          is_deleted: false,
          [method]: true,
        },
      });

      if (!menu) {
        res.unauthorized('Permission denied');
      }

      next();
    } catch (error: any) {
      console.error('Permission Check Error:', error);
      res.unauthorized(error?.message || 'Unauthorized');
    }
  };
};

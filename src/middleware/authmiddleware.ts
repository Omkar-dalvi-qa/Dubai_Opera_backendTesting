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
): Promise<void> => {
  try {
    const authHeader = req.headers['authorization'];

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.unauthorized('Authorization header missing or malformed');
      return;
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      res.unauthorized('Token missing');
      return;
    }

    const secret = process.env['JWT_SECRET'];
    if (!secret) {
      res.fail('JWT_SECRET not configured');
      return;
    }

    const decoded = jwt.verify(token, secret);
    if (!decoded || typeof decoded !== 'object' || !('id' in decoded)) {
      res.unauthorized('Invalid token payload');
      return;
    }

    const userId = (decoded as { id: string }).id;

    const user = await prisma.users.findFirst({
      where: { id: userId, is_active: true, is_deleted: false },
      select: {
        id: true,
        username: true,
        email: true,
        mobile: true,
        first_name: true,
        last_name: true,
        role: { select: { id: true, name: true } },
        organization: { select: { id: true, name: true } },
        business_unit: { select: { id: true, name: true } },
        location: { select: { id: true, name: true } },
        sub_location: { select: { id: true, name: true } },
      },
    });

    if (!user) {
      res.unauthorized('User not found');
      return;
    }

    req.user = user;
    next();
  } catch (error: any) {
    console.error('Auth Middleware Error:', error);
    res.unauthorized(error?.message || 'Unauthorized');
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

      const businessUnitRole = await prisma.business_unit_role_mapper.findFirst({
        where: {
          business_unit_id: user.business_unit.id,
          organization_id: user.organization.id,
          role_id: user.role.id,
          is_active: true,
          is_deleted: false,
        },
      });

      if (!businessUnitRole) {
        res.unauthorized('Business unit role not found');
        return;
      }

      const menu = await prisma.role_menu_access.findFirst({
        where: {
          bussiness_unit_role_id: businessUnitRole.id,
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

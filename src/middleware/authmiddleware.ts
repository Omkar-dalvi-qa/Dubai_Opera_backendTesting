import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '@/config/prisma';
import { checkUserDataScope, isOrganizationUser } from '@/utils/commonFunctions';
import { UserDataScope } from '@/types';
import { pos_session } from '@prisma/client';
// import { config } from '@/config/env';
// import { terminal_status } from '@prisma/client';


interface PosSession extends pos_session {
  sale_channel_id: number | null;
}
export interface AuthenticatedRequest extends Request {
  user?: any;
  posSession?: PosSession;
}

export const verifyUserToken = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const authHeader = req.headers['authorization'];
    // console.log('authHeader ====>', config.IS_PRODUCTION);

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

    const tokenRecord = await prisma.token.findFirst({
      where: {
        token: token,
        is_deleted: false,
        is_active: true,
        expires_at: {
          gt: new Date(),
        },
      },
    });
    // console.log('tokenRecord ====>', tokenRecord);

    if (!tokenRecord) {
      res.unauthorized('Invalid token');
      return;
    }

    const userId = (decoded as { id: number }).id;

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
        is_pos_user: true,
        is_instructor: true,
        is_super_admin: true,
      },
    });

    if (!user) {
      res.unauthorized('User not found');
      return;
    }

    const userDataScope: UserDataScope | null = await checkUserDataScope(user.id);

    if (!userDataScope) {
      res.unauthorized('User is not assigned to any organization');
      return;
    }

    const { active_bu_id } = req.query;
    // console.log('active_bu_id ====>', active_bu_id);
    if (
      active_bu_id &&
      !isOrganizationUser(userDataScope) &&
      !userDataScope.business_unit.includes(Number(active_bu_id))
    ) {
      res.unauthorized('Business unit not found');
      return;
    }

    userDataScope.business_unit = active_bu_id
      ? [Number(active_bu_id)]
      : userDataScope.business_unit;

    // if (user.is_pos_user) {
    //   const { terminal_code } = req.query;
    //   if (!terminal_code) {
    //     res.unauthorized('Terminal code is required');
    //     return;
    //   }
    //   const terminal = await prisma.terminal.findFirst({
    //     where: {
    //       code: terminal_code as string,
    //       is_deleted: false,
    //       is_active: true,
    //       status: terminal_status.APPROVED,
    //     },
    //   });
    //   if (!terminal) {
    //     res.unauthorized('This Terminal is not approved. Contact administrator');
    //     return;
    //   }
    // }

    req.user = {
      ...user,
      data_scope: userDataScope,
      token_record: tokenRecord,
      active_bu_id: active_bu_id ? Number(active_bu_id) : null,
    };
    next();
  } catch (error: any) {
    next(error);
  }
};

export const checkUserPermission = (
  path: string,
  method: 'can_read' | 'can_delete' | 'can_update' | 'can_create',
) => {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { user } = req;
      if (!user) {
        res.unauthorized('User not found');
        return;
      }

      console.log('user ====>', user);
      console.log('path ====>', path);
      console.log('method ====>', method);

      const isSuperAdmin = user.is_super_admin;

      console.log('isSuperAdmin ====>', isSuperAdmin);

      if (isSuperAdmin) {
        next();
        return;
      }


      const businessUnitIds =
        Number(user?.active_bu_id) > 0
          ? [Number(user.active_bu_id)]
          : Array.isArray(user?.data_scope?.business_unit)
            ? user.data_scope.business_unit
                .map((id: unknown) => Number(id))
                .filter((id: number) => Number.isFinite(id) && id > 0)
            : [];

      console.log('businessUnitIds ====>', businessUnitIds);
      if (businessUnitIds.length === 0) {
        res.unauthorized('Business unit context is required');
        return;
      }

      const businessUnitRole = await prisma.business_unit_role_mapper.findFirst({
        where: {
          business_unit_id: { in: businessUnitIds },
          organization_id: user.organization.id,
          role_id: user.role.id,
          is_active: true,
          is_deleted: false,
        },
      });

      console.log('businessUnitRole ====>', businessUnitRole);

      if (!businessUnitRole) {
        res.unauthorized('Business unit role not found');
        return;
      }

      const menuAccess = await prisma.role_menu_access.findFirst({
        where: {
          bussiness_unit_role_id: businessUnitRole?.id,
          menu: {
            path: path,
          },
          is_active: true,
          is_deleted: false,
        },
        select: {
          is_allowed: true,
          can_read: true,
          can_create: true,
          can_update: true,
          can_delete: true,
        },
      });

      console.log('menuAccess ====>', menuAccess);

      if (!menuAccess || !menuAccess.is_allowed) {
        res.unauthorized('Module access denied');
        return;
      }

      if (!menuAccess[method]) {
        const permissionLabelMap: Record<
          'can_read' | 'can_delete' | 'can_update' | 'can_create',
          string
        > = {
          can_read: 'read',
          can_create: 'create',
          can_update: 'update',
          can_delete: 'delete',
        };
        const permissionLabel = permissionLabelMap[method];
        res.fail(`Permission denied: '${permissionLabel}' access is not allowed on '${path}'`, 403);
        return;
      }

      next();
    } catch (error: any) {
      console.error('Permission Check Error:', error);
      res.unauthorized(error?.message || 'Unauthorized');
    }
  };
};

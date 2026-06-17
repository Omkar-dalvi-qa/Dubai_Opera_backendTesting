import bcrypt from 'bcryptjs';

import { prisma } from '@/config/prisma';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { AppError } from '@/middleware/errorHandler';
import { checkUserDataScope } from '@/utils/commonFunctions';

export type SupervisorCredentials = {
  username: string;
  password: string;
};

export async function verifyPosSupervisorCredentials(
  posUser: AuthenticatedRequest['user'],
  credentials: SupervisorCredentials,
): Promise<{ supervisorUserId: number }> {
  const username = String(credentials.username ?? '').trim();
  const password = String(credentials.password ?? '');
  if (!username || !password) {
    throw new AppError('Supervisor username and password are required', 400);
  }

  const supervisorUser = await prisma.users.findFirst({
    where: {
      username,
      is_deleted: false,
      is_active: true,
    },
    select: {
      id: true,
      password_hash: true,
      is_supervisor: true,
      role: {
        select: {
          name: true,
        },
      },
    },
  });

  if (!supervisorUser) {
    throw new AppError('Supervisor was not found', 401);
  }

  const isPasswordValid = await bcrypt.compare(password, supervisorUser.password_hash);
  if (!isPasswordValid) {
    throw new AppError('The supervisor password is invalid', 401);
  }

  const roleName = String(supervisorUser.role?.name ?? '')
    .trim()
    .toLowerCase();
  const isPosSupervisor =
    supervisorUser.is_supervisor || roleName === 'pos supervisor';

  if (!isPosSupervisor) {
    throw new AppError('User is not authorized as a POS supervisor', 403);
  }

  const posUserToken = posUser.token_record;
  const supervisorDataScope = await checkUserDataScope(supervisorUser.id);
  if (!supervisorDataScope) {
    throw new AppError('Supervisor is not assigned to an organization', 403);
  }

  const isAllowed =
    (posUserToken.business_unit_id &&
      supervisorDataScope.business_unit.includes(posUserToken.business_unit_id)) ||
    (posUserToken.location_id &&
      supervisorDataScope.location.includes(posUserToken.location_id)) ||
    (posUserToken.sub_location_id &&
      supervisorDataScope.sub_location.includes(posUserToken.sub_location_id));

  if (!isAllowed) {
    throw new AppError('Supervisor is not allowed to authorize this action', 403);
  }

  return { supervisorUserId: supervisorUser.id };
}

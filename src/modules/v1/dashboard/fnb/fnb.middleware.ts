import { NextFunction, Response } from 'express';
import { prisma } from '@/config/prisma';
import type { AuthenticatedRequest } from '@/middleware/authmiddleware';

/**
 * After `verifyUserToken`: only organizations with `has_fnb` may access `/dashboard/fnb/*`.
 */
export async function verifyOrganizationHasFnb(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const organizationId = req.user?.data_scope?.organization;
    if (organizationId == null) {
      res.unauthorized('Organization context is missing');
      return;
    }

    const org = await prisma.organization.findFirst({
      where: { id: Number(organizationId), is_deleted: false },
      select: { id: true, has_fnb: true },
    });

    if (!org) {
      res.unauthorized('Organization was not found');
      return;
    }

    if (!org.has_fnb) {
      res.fail('Food & Beverage (FNB) is not enabled for this organization', 403);
      return;
    }

    next();
  } catch (err) {
    next(err);
  }
}

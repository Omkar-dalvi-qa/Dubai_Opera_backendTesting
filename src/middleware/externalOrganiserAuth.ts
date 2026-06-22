import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '@/config/prisma';
import { config } from '@/config/env';
import type { ExternalRequest } from '@/middleware/externalAuth';

export const EXTERNAL_ORGANISER_ROLES = ['organiser', 'manager'] as const;
export type ExternalOrganiserRole = (typeof EXTERNAL_ORGANISER_ROLES)[number];

/**
 * Authenticates an event organiser or manager for external API routes (e.g. POST /external/organisers/events).
 *
 * Expects the same JWT issued by POST /external/organisers/login (`{ id: userId }`, signed with app JWT secret).
 *
 * Token may be sent as:
 * - `Authorization: Bearer <token>`
 * - `X-Organiser-Token: <token>`
 *
 * Distributor access (`verifyExternalAccessKey`) must still run first on the router so `req.distributor` is set.
 */
export function createVerifyExternalOrganiserToken(allowedRoles: readonly string[]) {
  const normalizedAllowedRoles = allowedRoles.map(role => role.trim().toLowerCase());

  return async (req: ExternalRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const authHeader = req.headers.authorization;
      let token: string | undefined;
      if (typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')) {
        token = authHeader.slice(7).trim();
      }
      if (!token) {
        const headerToken = req.headers['x-organiser-token'];
        if (typeof headerToken === 'string') {
          token = headerToken.trim();
        }
      }

      if (!token) {
        res.unauthorized('Organiser token is required (Authorization: Bearer or X-Organiser-Token)');
        return;
      }

      let decoded: jwt.JwtPayload;
      try {
        decoded = jwt.verify(token, config.JWT.SECRET) as jwt.JwtPayload;
      } catch {
        res.unauthorized('Invalid or expired organiser token');
        return;
      }

      if (!decoded || typeof decoded !== 'object') {
        res.unauthorized('Invalid organiser token payload');
        return;
      }

      const userId = Number(decoded['id']);
      if (!Number.isInteger(userId) || userId <= 0) {
        res.unauthorized('Invalid organiser token payload');
        return;
      }

      const user = await prisma.users.findFirst({
        where: {
          id: userId,
          is_deleted: false,
          is_active: true,
          role: {
            is: {
              is_deleted: false,
              is_active: true,
            },
          },
        },
        select: {
          id: true,
          username: true,
          organization_id: true,
          first_name: true,
          last_name: true,
          role: {
            select: {
              name: true,
            },
          },
        },
      });

      if (!user?.role?.name) {
        res.unauthorized('Organiser is not valid or no longer active');
        return;
      }

      const roleName = user.role.name.trim().toLowerCase();
      if (!normalizedAllowedRoles.includes(roleName)) {
        if (normalizedAllowedRoles.length === 1) {
          res.fail('This endpoint is not permitted for your role', 403);
          return;
        }
        res.unauthorized('Organiser is not valid or no longer active');
        return;
      }

      req.organiser = {
        id: user.id,
        username: user.username,
        organization_id: user.organization_id,
        first_name: user.first_name,
        last_name: user.last_name,
        role: roleName,
      };

      next();
    } catch (error) {
      console.error('External organiser authentication error:', error);
      res.fail('Organiser authentication failed', 500);
    }
  };
}

/** Organiser and manager roles — used by existing external organiser APIs. */
export const verifyExternalOrganiserToken = createVerifyExternalOrganiserToken(EXTERNAL_ORGANISER_ROLES);

/** Manager role only — used by manager-restricted external organiser APIs (e.g. revenue). */
export const verifyExternalOrganiserManagerToken = createVerifyExternalOrganiserToken(['manager']);

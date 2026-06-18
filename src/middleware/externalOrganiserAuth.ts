import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '@/config/prisma';
import { config } from '@/config/env';
import { logger } from '@/config/logger';
import { capturePosthogException } from '@/services/posthog-logs.service';
import type { ExternalRequest } from '@/middleware/externalAuth';

function logOrganiserAuthFailed(operation: string, error?: unknown, userId?: number): void {
  logger.warn(
    {
      type: 'external_auth_failed',
      module: 'external',
      operation,
      ...(userId != null ? { userId } : {}),
      ...(error ? { err: error } : {}),
    },
    'External organiser authentication failed',
  );
  if (error) {
    void capturePosthogException(error, {
      module: 'external',
      source: 'externalOrganiserAuth',
      operation,
      ...(userId != null ? { userId } : {}),
    });
  }
}

/**
 * Authenticates an event organiser for external API routes (e.g. POST /external/organisers/events).
 *
 * Expects the same JWT issued by POST /external/organisers/login (`{ id: userId }`, signed with app JWT secret).
 *
 * Token may be sent as:
 * - `Authorization: Bearer <token>`
 * - `X-Organiser-Token: <token>`
 *
 * Distributor access (`verifyExternalAccessKey`) must still run first on the router so `req.distributor` is set.
 */
export const verifyExternalOrganiserToken = async (
  req: ExternalRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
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
      logOrganiserAuthFailed('verifyExternalOrganiserToken.missingToken');
      res.unauthorized('Organiser token is required (Authorization: Bearer or X-Organiser-Token)');
      return;
    }

    let decoded: jwt.JwtPayload;
    try {
      decoded = jwt.verify(token, config.JWT.SECRET) as jwt.JwtPayload;
    } catch {
      logOrganiserAuthFailed('verifyExternalOrganiserToken.invalidJwt');
      res.unauthorized('Invalid or expired organiser token');
      return;
    }

    if (!decoded || typeof decoded !== 'object') {
      logOrganiserAuthFailed('verifyExternalOrganiserToken.invalidPayload');
      res.unauthorized('Invalid organiser token payload');
      return;
    }

    const userId = Number(decoded['id']);
    if (!Number.isInteger(userId) || userId <= 0) {
      logOrganiserAuthFailed('verifyExternalOrganiserToken.invalidPayload');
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
            name: { equals: 'organiser' },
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
      },
    });

    if (!user) {
      logOrganiserAuthFailed('verifyExternalOrganiserToken.invalidUser', undefined, userId);
      res.unauthorized('Organiser is not valid or no longer active');
      return;
    }

    req.organiser = {
      id: user.id,
      username: user.username,
      organization_id: user.organization_id,
      first_name: user.first_name,
      last_name: user.last_name,
    };

    next();
  } catch (error) {
    logOrganiserAuthFailed('verifyExternalOrganiserToken', error);
    res.fail('Organiser authentication failed', 500);
  }
};

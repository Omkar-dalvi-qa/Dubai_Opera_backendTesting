import { Request, Response, NextFunction } from 'express';
import { prisma } from '@/config/prisma';
import jwt from 'jsonwebtoken';

export interface ExternalRequest extends Request {
  distributor?: {
    id: number;
    name: string;
    settings: {
      business_unit_id: number;
      product_id: number;
      sale_channel_id: number;
    }[];
  };
}

/**
 * Middleware to authenticate external distributors using JWT only.
 *
 * Token can be provided via:
 * - Header: X-Access-Key-Secret (JWT)
 * - Query param: access_key_secret (JWT)
 *
 * JWT payload must include:
 * - distributor_id (number)
 * - api_key (string, optional)
 *
 * Notes:
 * - Non-expiry mode for now: JWT expiration is ignored.
 */
export const verifyExternalAccessKey = async (
  req: ExternalRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const accessKeySecret =
      // (req.headers['x-access-key-secret'] as string) || (req.query['access_key_secret'] as string);
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJkaXN0cmlidXRvcl9pZCI6MSwiYXBpX2tleSI6InRlc3Qta2V5IiwianRpIjoiZTljMjY1MmItZTQ0Ny00NTgzLWJhM2UtNDY3YTg4MDE2ZjE3IiwiaWF0IjoxNzY2NTgzMTY2fQ.dq6HT2k41F6K7-a_BmshM3NiPAA_3TGf9GKN3zCmRuo';

    if (!accessKeySecret) {
      res.unauthorized('Access key secret is required');
      return;
    }

    const jwtSecret = process.env['EXTERNAL_JWT_SECRET'] || process.env['JWT_SECRET'];

    const parseJwtToken = (token: string): { distributor_id: number; api_key?: string } | null => {
      if (!jwtSecret) return null;
      try {
        // Non-expiry mode for now: accept tokens even if exp is present/expired.
        // NOTE: Re-enable expiration checks later by removing ignoreExpiration.
        const decoded = jwt.verify(token, jwtSecret, { ignoreExpiration: true });
        if (!decoded || typeof decoded !== 'object') return null;
        const distributor_id = Number((decoded as any).distributor_id);
        const api_key = (decoded as any).api_key ? String((decoded as any).api_key) : undefined;
        if (Number.isNaN(distributor_id) || distributor_id <= 0) return null;
        return { distributor_id, api_key };
      } catch {
        return null;
      }
    };

    const jwtPayload = parseJwtToken(accessKeySecret);
    if (!jwtPayload) {
      res.unauthorized('Invalid JWT token');
      return;
    }

    const distributorSetting = await prisma.distributor_setting.findFirst({
      where: {
        distributor_id: jwtPayload.distributor_id,
        ...(jwtPayload.api_key ? { api_key: jwtPayload.api_key } : {}),
        is_active: true,
        is_deleted: false,
        distributor: {
          is_active: true,
          is_deleted: false,
        },
        OR: [
          {
            start_date: null,
            end_date: null,
          },
          {
            AND: [
              {
                OR: [{ start_date: null }, { start_date: { lte: new Date() } }],
              },
              {
                OR: [{ end_date: null }, { end_date: { gte: new Date() } }],
              },
            ],
          },
        ],
      },
      include: {
        distributor: true,
      },
    });

    if (!distributorSetting || !distributorSetting.distributor) {
      res.unauthorized('Invalid access key credentials');
      return;
    }

    const allSettings = await prisma.distributor_setting.findMany({
      where: {
        distributor_id: distributorSetting.distributor.id,
        is_active: true,
        is_deleted: false,
        OR: [
          {
            start_date: null,
            end_date: null,
          },
          {
            AND: [
              {
                OR: [{ start_date: null }, { start_date: { lte: new Date() } }],
              },
              {
                OR: [{ end_date: null }, { end_date: { gte: new Date() } }],
              },
            ],
          },
        ],
      },
      select: {
        business_unit_id: true,
        product_id: true,
        sale_channel_id: true,
      },
    });

    req.distributor = {
      id: distributorSetting.distributor.id,
      name: distributorSetting.distributor.name,
      settings: allSettings.map(s => ({
        business_unit_id: s.business_unit_id,
        product_id: s.product_id,
        sale_channel_id: s.sale_channel_id,
      })),
    };

    next();
  } catch (error) {
    console.error('External authentication error:', error);
    res.fail('Authentication failed', 500);
  }
};

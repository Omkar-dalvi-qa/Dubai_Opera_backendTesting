import { Request, Response, NextFunction } from 'express';
import { prisma } from '@/config/prisma';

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
 * Middleware to authenticate external distributors using access_key_id and access_key_secret
 * Keys can be provided via:
 * - Headers: X-Access-Key-Id and X-Access-Key-Secret
 * - Query params: access_key_id and access_key_secret
 */
export const verifyExternalAccessKey = async (
  req: ExternalRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const accessKeyId =
      (req.headers['x-access-key-id'] as string) || (req.query['access_key_id'] as string);
    const accessKeySecret =
      (req.headers['x-access-key-secret'] as string) || (req.query['access_key_secret'] as string);

    if (!accessKeyId || !accessKeySecret) {
      res.unauthorized('Access key ID and secret are required');
      return;
    }

    const distributorSetting = await prisma.distributor_setting.findFirst({
      where: {
        api_key: accessKeyId,
        api_secret: accessKeySecret,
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

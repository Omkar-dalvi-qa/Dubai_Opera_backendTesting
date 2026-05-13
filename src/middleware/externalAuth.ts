import { Request, Response, NextFunction } from 'express';
import { prisma } from '@/config/prisma';
import jwt from 'jsonwebtoken';
import { SalesChannelSettings } from '@/modules/v1/dashboard/sale-channel/sale-channel.types';
import moment from 'moment';

export interface ExternalRequest extends Request {
  distributor?: {
    id: number;
    name: string;
    business_unit_ids: number[];
    product_ids: number[];
    // api_key: string;
    start_date: string | null;
    end_date: string | null;
    settings: SalesChannelSettings | undefined;
    allowed_days_of_week: NonNullable<SalesChannelSettings['allowed_days_of_week']>;
    sale_channel: { id: number; code: string; name: string };
    // settings: {
    //   business_unit_id: number;
    //   product_id: number;
    //   sale_channel_id: number;
    //   start_date: Date | null;
    //   end_date: Date | null;
    //   settings: any | null;
    //   api_key: string;
    // }[];
  };
  /** Set by `verifyExternalOrganiserToken` on organiser-only external routes. */
  organiser?: {
    id: number;
    username: string;
    organization_id: number;
    first_name: string | null;
    last_name: string | null;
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
      (req.headers['x-access-key-secret'] as string) || (req.query['access_key_secret'] as string);
    // 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJkaXN0cmlidXRvcl9pZCI6MSwiYXBpX2tleSI6InRlc3QiLCJqdGkiOiJiZjRjMWU0Ny0xNzJmLTQ5YmMtOWMwMi1jOTE0YWM2MzE3YzIiLCJpYXQiOjE3NzA3MDMzMDZ9.KRlv39yq8R-oLdda5ykfAi3EV0Twt9iNplOYqbceX90';

    if (!accessKeySecret) {
      res.unauthorized('Access key secret is required');
      return;
    }
    
    console.log('manavaccessKeySecret===>', accessKeySecret);

    const jwtSecret = process.env['EXTERNAL_JWT_SECRET'] || process.env['JWT_SECRET'];

    const parseJwtToken = (token: string): { distributor_id: number } | null => {
      if (!jwtSecret) return null;
      try {
        // Non-expiry mode for now: accept tokens even if exp is present/expired.
        // NOTE: Re-enable expiration checks later by removing ignoreExpiration.
        const decoded = jwt.verify(token, jwtSecret, { ignoreExpiration: true });
        if (!decoded || typeof decoded !== 'object') return null;
        const distributor_id = Number((decoded as any).distributor_id);
        // const api_key = (decoded as any).api_key ? String((decoded as any).api_key) : undefined;
        if (Number.isNaN(distributor_id) || distributor_id <= 0) return null;
        return { distributor_id };
      } catch {
        return null;
      }
    };

    const jwtPayload = parseJwtToken(accessKeySecret);
    if (!jwtPayload) {
      res.unauthorized('Invalid JWT token');
      return;
    }

    console.log('manavjwtPayload===>', jwtPayload);

    const distributor = await prisma.distributor.findFirst({
      where: {
        id: jwtPayload.distributor_id,
        // api_key: jwtPayload.api_key,
        is_active: true,
        is_deleted: false,
      },
      include: {
        distributorBusinessUnits: true,
        distributorProducts: true,
      },
    });

    console.log('manavdistributor===>', distributor);

    if (!distributor) {
      res.unauthorized('Invalid access key credentials');
      return;
    }

    console.log('manavdistributor.start_date===>', distributor.start_date);
    console.log('manavdistributor.end_date===>', distributor.end_date);

    if (distributor.start_date && distributor.end_date) {
      if (
        moment(distributor.start_date).isAfter(moment()) ||
        moment(distributor.end_date).isBefore(moment())
      ) {
        res.unauthorized('Distributor is not active');
        return;
      }
    }

    

    // Day-of-week gate from distributor.settings_json.allowed_days_of_week
    // (see SalesChannelSettings). Skip when missing/empty (no restriction).
    const distributorSettings =
      distributor.settings_json && typeof distributor.settings_json === 'object'
        ? (distributor.settings_json as SalesChannelSettings)
        : null;
    console.log('manavdistributorSettings===>', distributorSettings);
    const allowedDaysOfWeek = Array.isArray(distributorSettings?.allowed_days_of_week)
      ? (distributorSettings!.allowed_days_of_week as string[]).filter(
          (d): d is string => typeof d === 'string' && d.trim() !== '',
        )
      : [];
      console.log('manavallowedDaysOfWeek===>', allowedDaysOfWeek);
    // if (allowedDaysOfWeek.length > 0) {
    //   const today = moment().format('ddd').toUpperCase();
    //   const normalized = allowedDaysOfWeek.map(d => d.trim().toUpperCase());
    //   if (!normalized.includes(today)) {
    //     res.unauthorized('Distributor is not allowed to operate today');
    //     return;
    //   }
    // }

    

    // console.log('jwtPayload', jwtPayload);

    // const distributorSetting = await prisma.distributor_setting.findFirst({
    //   where: {
    //     distributor_id: jwtPayload.distributor_id,
    //     ...(jwtPayload.api_key ? { api_key: jwtPayload.api_key } : {}),
    //     is_active: true,
    //     is_deleted: false,
    //     distributor: {
    //       is_active: true,
    //       is_deleted: false,
    //     },
    //     OR: [
    //       {
    //         start_date: null,
    //         end_date: null,
    //       },
    //       {
    //         AND: [
    //           {
    //             OR: [{ start_date: null }, { start_date: { lte: new Date() } }],
    //           },
    //           {
    //             OR: [{ end_date: null }, { end_date: { gte: new Date() } }],
    //           },
    //         ],
    //       },
    //     ],
    //   },
    //   include: {
    //     distributor: true,
    //   },
    // });

    // if (!distributorSetting || !distributorSetting.distributor) {
    //   res.unauthorized('Invalid access key credentials');
    //   return;
    // }

    // const allSettings = await prisma.distributor_setting.findMany({
    //   where: {
    //     distributor_id: distributorSetting.distributor.id,
    //     is_active: true,
    //     is_deleted: false,
    //   },
    //   select: {
    //     business_unit_id: true,
    //     product_id: true,
    //     sale_channel_id: true,
    //     start_date: true,
    //     end_date: true,
    //     settings: true,
    //     api_key: true,
    //   },
    // });

    const saleChannel = await prisma.sale_channel.findFirst({
      where: {
        is_deleted: false,
        is_active: true,
        code: 'THIRD_PARTY',
      },
      select: {
        id: true,
        code: true,
        name: true,
      },
    });

    if (!saleChannel) {
      res.unauthorized('Sale channel not found');
      return;
    }

    console.log('manavsaleChannel===>', saleChannel);

    req.distributor = {
      id: distributor.id,
      name: distributor.name,
      business_unit_ids: distributor.distributorBusinessUnits.map(bu => bu.business_unit_id),
      product_ids: distributor.distributorProducts.map(p => p.product_id),
      // api_key: distributor.api_key,
      start_date: distributor.start_date
        ? moment(distributor.start_date).format('YYYY-MM-DD')
        : null,
      end_date: distributor.end_date ? moment(distributor.end_date).format('YYYY-MM-DD') : null,
      settings: distributor.settings_json
        ? (distributor.settings_json as SalesChannelSettings)
        : undefined,
      allowed_days_of_week: (allowedDaysOfWeek.map(d => d.toUpperCase()) ?? []) as NonNullable<
        SalesChannelSettings['allowed_days_of_week']
      >,
      sale_channel: saleChannel,
      
    };

    console.log('manavreq.distributor===>', req.distributor);

    next();
  } catch (error) {
    console.error('External authentication error:', error);
    res.fail('Authentication failed1', 500);
  }
};

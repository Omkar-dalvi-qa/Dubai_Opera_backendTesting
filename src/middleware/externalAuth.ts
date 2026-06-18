import { Request, Response, NextFunction } from 'express';
import { prisma } from '@/config/prisma';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import {
  ApiAccessMode,
  SalesChannelSettings,
} from '@/modules/v1/dashboard/sale-channel/sale-channel.types';
import moment from 'moment';
import { logger } from '@/config/logger';
import { capturePosthogException } from '@/services/posthog-logs.service';
import {
  isExternalApiRequestAllowedForReq,
  resolveApiAccessMode,
} from '@/middleware/external-api-scope';

function logExternalAuthFailed(
  operation: string,
  error?: unknown,
  distributorId?: number,
): void {
  logger.warn(
    {
      type: 'external_auth_failed',
      module: 'external',
      operation,
      ...(distributorId != null ? { distributorId } : {}),
      ...(error ? { err: error } : {}),
    },
    'External authentication failed',
  );
  if (error) {
    void capturePosthogException(error, {
      module: 'external',
      source: 'externalAuth',
      operation,
      ...(distributorId != null ? { distributorId } : {}),
    });
  }
}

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
    api_access_mode: ApiAccessMode;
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

function tokensMatchSecurely(presented: string, stored: string): boolean {
  const a = Buffer.from(presented);
  const b = Buffer.from(stored);
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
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
      logExternalAuthFailed('verifyExternalAccessKey.missingSecret');
      res.unauthorized('Access key secret is required');
      return;
    }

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
      logExternalAuthFailed('verifyExternalAccessKey.invalidJwt');
      res.unauthorized('Invalid JWT token');
      return;
    }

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

    if (!distributor) {
      logExternalAuthFailed('verifyExternalAccessKey.invalidDistributor', undefined, jwtPayload.distributor_id);
      res.unauthorized('Invalid access key credentials');
      return;
    }

    const storedSecret = distributor.api_secret?.trim();
    if (!storedSecret) {
      logExternalAuthFailed('verifyExternalAccessKey.missingStoredSecret', undefined, distributor.id);
      res.unauthorized('Invalid access key credentials');
      return;
    }

    const presentedSecret = accessKeySecret.trim();
    if (!tokensMatchSecurely(presentedSecret, storedSecret)) {
      logExternalAuthFailed('verifyExternalAccessKey.secretMismatch', undefined, distributor.id);
      res.unauthorized('Invalid access key credentials');
      return;
    }

    if (distributor.start_date && distributor.end_date) {
      if (
        moment(distributor.start_date).isAfter(moment()) ||
        moment(distributor.end_date).isBefore(moment())
      ) {
        logExternalAuthFailed('verifyExternalAccessKey.inactiveDistributor', undefined, distributor.id);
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

    const allowedDaysOfWeek = Array.isArray(distributorSettings?.allowed_days_of_week)
      ? (distributorSettings!.allowed_days_of_week as string[]).filter(
          (d): d is string => typeof d === 'string' && d.trim() !== '',
        )
      : [];

    // if (allowedDaysOfWeek.length > 0) {
    //   const today = moment().format('ddd').toUpperCase();
    //   const normalized = allowedDaysOfWeek.map(d => d.trim().toUpperCase());
    //   if (!normalized.includes(today)) {
    //     res.unauthorized('Distributor is not allowed to operate today');
    //     return;
    //   }
    // }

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

    const api_access_mode = resolveApiAccessMode(distributorSettings?.api_access_mode);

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
      api_access_mode,
      sale_channel: saleChannel,
    };

    if (!isExternalApiRequestAllowedForReq(api_access_mode, req)) {
      logExternalAuthFailed('verifyExternalAccessKey.forbiddenEndpoint', undefined, distributor.id);
      res.fail('Endpoint not permitted for external API access mode', 403);
      return;
    }

    next();
  } catch (error) {
    logExternalAuthFailed('verifyExternalAccessKey', error);
    res.fail('Authentication failed', 500);
  }
};

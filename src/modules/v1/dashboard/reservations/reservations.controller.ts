import { NextFunction, Response } from 'express';

import { ReservationsService } from './reservations.service';
import type {
  DeactivateReservationsPayload,
  GetOpenReservationsParams,
} from './reservations.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const reservationsService = new ReservationsService();

export class ReservationsController {
  async getOpenReservations(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'created_at:desc',
        sale_channel_id,
        external_distributor_id,
      } = req.query;

      const params: GetOpenReservationsParams = {
        page: Number(page),
        limit: Number(limit),
        search: String(search ?? ''),
        is_all: Boolean(is_all),
        sort: String(sort),
        sale_channel_id:
          sale_channel_id !== undefined && sale_channel_id !== null
            ? String(sale_channel_id)
            : undefined,
        external_distributor_id:
          external_distributor_id !== undefined && external_distributor_id !== null
            ? String(external_distributor_id)
            : undefined,
      };

      const { reservations, total } = await reservationsService.getOpenReservations(
        params,
        req.user,
      );

      if (params.is_all) {
        res.success(reservations.data, 'Open reservations fetched successfully');
      } else {
        res.paginated(
          reservations,
          params.page,
          params.limit,
          total,
          'Open reservations fetched successfully',
        );
      }
    } catch (error) {
      next(error);
    }
  }

  async deactivateReservations(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const payload = req.body as DeactivateReservationsPayload;
      const result = await reservationsService.deactivateReservations(payload, req.user);
      res.success(result, 'Reservation(s) deactivated successfully');
    } catch (error) {
      next(error);
    }
  }
}

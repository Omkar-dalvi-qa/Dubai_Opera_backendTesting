import { NextFunction, Response } from 'express';

import { TicketClassService } from './ticket-classes.service';
import { TicketClassPayload, UpdateTicketClassPayload } from './ticket-classes.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { parseBoolean } from '@/utils/commonFunctions';
import {
  deleteDetailAndInvalidateList,
  deleteManyDetailsAndInvalidateList,
  getOrSetDetailCache,
  getOrSetListCache,
  setDetailAndInvalidateList,
} from '@/utils/controllerCache';

const ticketClassService = new TicketClassService();
const TICKET_CLASS_LIST_CACHE_PREFIX = 'ticket-classes:list:';
const TICKET_CLASS_DETAILS_CACHE_PREFIX = 'ticket-classes:detail:';

export class TicketClassController {
  async getAllTicketClasses(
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
        is_limited,
        business_unit_id,
        is_active,
      } = req.query;

      const organization_id = req.user.data_scope.organization;
      const queryPayload = {
          page: Number(page),
          limit: Number(limit),
          search: String(search),
          is_all: Boolean(is_all),
          sort: String(sort),
          is_limited: Boolean(is_limited),
          business_unit_id: business_unit_id ? Number(business_unit_id) : null,
          is_active: parseBoolean(is_active),
      };
      // const { data: result } = await getOrSetListCache<{ ticketClasses: any; total: number }>(
      //   TICKET_CLASS_LIST_CACHE_PREFIX,
      //   { ...queryPayload, organization_id },
      //   () => ticketClassService.getAllTicketClasses(queryPayload, organization_id),
      // );

      const data = await ticketClassService.getAllTicketClasses(queryPayload, organization_id);

      if (is_all) {
        res.success(data.ticketClasses.data, 'Ticket classes fetched successfully');
      } else {
        res.paginated(
          data.ticketClasses,
          Number(page),
          Number(limit),
          Number(data.total),
          'Ticket classes fetched successfully',
        );
      }
    } catch (error) {
      console.log('error ====>', error);
      next(error);
    }
  }

  async getTicketClassById(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const organization_id = req.user.data_scope.organization;
      const { data: ticketClass } = await getOrSetDetailCache<Record<string, unknown>>(
        TICKET_CLASS_DETAILS_CACHE_PREFIX,
        { id, organization_id },
        () => ticketClassService.getTicketClassById(Number(id), organization_id),
      );
      res.success(ticketClass, 'Ticket class found successfully');
    } catch (error) {
      next(error);
    }
  }

  async createTicketClass(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const payload: TicketClassPayload = req.body;
      const organization_id = req.user.data_scope.organization;
      const ticketClass = await ticketClassService.createTicketClass(payload, organization_id);
      await setDetailAndInvalidateList(
        TICKET_CLASS_DETAILS_CACHE_PREFIX,
        TICKET_CLASS_LIST_CACHE_PREFIX,
        { id: ticketClass.id, organization_id },
        ticketClass,
      );
      res.created(ticketClass, 'Ticket class created successfully');
    } catch (error) {
      next(error);
    }
  }

  async updateTicketClass(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateTicketClassPayload = req.body;
      const organization_id = req.user.data_scope.organization;
      const ticketClass = await ticketClassService.updateTicketClass(
        Number(id),
        payload,
        organization_id,
      );
      await setDetailAndInvalidateList(
        TICKET_CLASS_DETAILS_CACHE_PREFIX,
        TICKET_CLASS_LIST_CACHE_PREFIX,
        { id, organization_id },
        ticketClass,
      );
      res.success(ticketClass, 'Ticket class updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteTicketClass(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const organization_id = req.user.data_scope.organization;
      const ticketClass = await ticketClassService.deleteTicketClass(Number(id), organization_id);
      await deleteDetailAndInvalidateList(
        TICKET_CLASS_DETAILS_CACHE_PREFIX,
        TICKET_CLASS_LIST_CACHE_PREFIX,
        { id, organization_id },
      );
      res.success(ticketClass, 'Ticket class deleted successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteTicketClassBulk(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const organization_id = req.user.data_scope.organization;
      const idsParam = req.query['ids'] as string;
      const ids = idsParam
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !Number.isNaN(n));
      if (!ids.length) {
        throw new Error('Valid ids are required');
      }
      const result = await ticketClassService.deleteTicketClassBulk(ids, organization_id);
      await deleteManyDetailsAndInvalidateList(
        TICKET_CLASS_DETAILS_CACHE_PREFIX,
        TICKET_CLASS_LIST_CACHE_PREFIX,
        ids.map((ticketClassId) => ({ id: ticketClassId, organization_id })),
      );
      res.success(result, `Ticket class(es) deleted successfully (${result.count} deleted)`);
    } catch (error) {
      next(error);
    }
  }

  async getTicketClassesByTicketType(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { ticket_type_id } = req.query;
      const organization_id = req.user.data_scope.organization;

      if (!ticket_type_id) {
        res.fail('ticket_type_id is required');
        return;
      }

      const ticketClasses = await ticketClassService.getTicketClassesByTicketType(
        Number(ticket_type_id),
        organization_id,
      );
      res.success(ticketClasses, 'Ticket classes fetched successfully');
    } catch (error) {
      console.log('error ====>', error);
      next(error);
    }
  }
}

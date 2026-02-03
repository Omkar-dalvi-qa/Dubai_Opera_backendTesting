import { NextFunction, Response } from 'express';

import { TicketTypeService } from './ticket-types.service';
import { TicketTypePayload, UpdateTicketTypePayload } from './ticket-types.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const ticketTypeService = new TicketTypeService();

export class TicketTypeController {
  async getAllTicketTypes(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { page = 1, limit, search, is_all, sort = 'created_at:desc', is_limited, is_active } = req.query;

      const parseBoolean = (value: any): boolean | undefined => {
        if (value === undefined) return undefined;
        if (value === 'true' || value === true) return true;
        if (value === 'false' || value === false) return false;
        return undefined;
      };

      const organization_id = req.user.data_scope.organization;

      const { ticketTypes, total } = await ticketTypeService.getAllTicketTypes(
        {
          page: Number(page),
          limit: Number(limit),
          search: String(search),
          is_all: parseBoolean(is_all),
          sort: String(sort),
          is_limited: parseBoolean(is_limited),
          is_active: parseBoolean(is_active),
        },
        organization_id,
      );

      if (is_all) {
        res.success(ticketTypes.data, 'Ticket types fetched successfully');
      } else {
        res.paginated(
          ticketTypes,
          Number(page),
          Number(limit),
          Number(total),
          'Ticket types fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllTicketTypes error ====>', error);
      next(error);
    }
  }

  async getTicketTypeById(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const organization_id = req.user.data_scope.organization;
      const ticketType = await ticketTypeService.getTicketTypeById(Number(id), organization_id);
      res.success(ticketType, 'Ticket type found successfully');
    } catch (error) {
      next(error);
    }
  }

  async createTicketType(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const payload: TicketTypePayload = req.body;
      const organization_id = req.user.data_scope.organization;
      const ticketType = await ticketTypeService.createTicketType(payload, organization_id);
      res.created(ticketType, 'Ticket type created successfully');
    } catch (error) {
      next(error);
    }
  }

  async updateTicketType(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateTicketTypePayload = req.body;
      const organization_id = req.user.data_scope.organization;
      const ticketType = await ticketTypeService.updateTicketType(
        Number(id),
        payload,
        organization_id,
      );
      res.success(ticketType, 'Ticket type updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteTicketType(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const organization_id = req.user.data_scope.organization;
      const ticketType = await ticketTypeService.deleteTicketType(Number(id), organization_id);
      res.success(ticketType, 'Ticket type deleted successfully');
    } catch (error) {
      next(error);
    }
  }
}

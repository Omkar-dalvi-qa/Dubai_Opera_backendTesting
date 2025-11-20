import { Request, Response } from 'express';

import { TicketTypeService } from './ticket-types.service';
import { TicketTypePayload, UpdateTicketTypePayload } from './ticket-types.types';

const ticketTypeService = new TicketTypeService();

export class TicketTypeController {
  async getAllTicketTypes(req: Request, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'created_at:desc',
        is_limited,
      } = req.query;

      const { ticketTypes, total } = await ticketTypeService.getAllTicketTypes({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
      });

      if (is_all) {
        res.success(
          ticketTypes.data,
          'Ticket types fetched successfully'
        )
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
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getTicketTypeById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const ticketType = await ticketTypeService.getTicketTypeById(String(id));
      res.success(ticketType, 'Ticket type found successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createTicketType(req: Request, res: Response): Promise<void> {
    try {
      const payload: TicketTypePayload = req.body;
      const ticketType = await ticketTypeService.createTicketType(payload);
      res.created(ticketType, 'Ticket type created successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateTicketType(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateTicketTypePayload = req.body;
      const ticketType = await ticketTypeService.updateTicketType(String(id), payload);
      res.success(ticketType, 'Ticket type updated successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteTicketType(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const ticketType = await ticketTypeService.deleteTicketType(String(id));
      res.success(ticketType, 'Ticket type deleted successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}


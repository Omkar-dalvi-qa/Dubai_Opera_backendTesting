import { Request, Response } from 'express';

import { TicketClassService } from './ticket-classes.service';
import { TicketClassPayload, UpdateTicketClassPayload } from './ticket-classes.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const ticketClassService = new TicketClassService();

export class TicketClassController {
  async getAllTicketClasses(req: Request, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'created_at:desc',
        is_limited,
        business_unit_id,
      } = req.query;

      const { ticketClasses, total } = await ticketClassService.getAllTicketClasses({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
        business_unit_id: business_unit_id ? String(business_unit_id) : null,
      });

      if (is_all) {
        res.success(
          ticketClasses.data,
          'Ticket classes fetched successfully'
        )
      } else {
        res.paginated(
          ticketClasses,
          Number(page),
          Number(limit),
          Number(total),
          'Ticket classes fetched successfully',
        );
      }
    } catch (error) {
      console.log('error ====>', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getTicketClassById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const ticketClass = await ticketClassService.getTicketClassById(String(id), req.user.organization_id);
      res.success(ticketClass, 'Ticket class found successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createTicketClass(req: Request, res: Response): Promise<void> {
    try {
      const payload: TicketClassPayload = req.body;
      const ticketClass = await ticketClassService.createTicketClass(payload);
      res.created(ticketClass, 'Ticket class created successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateTicketClass(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateTicketClassPayload = req.body;
      const ticketClass = await ticketClassService.updateTicketClass(String(id), payload);
      res.success(ticketClass, 'Ticket class updated successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteTicketClass(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const ticketClass = await ticketClassService.deleteTicketClass(String(id));
      res.success(ticketClass, 'Ticket class deleted successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}

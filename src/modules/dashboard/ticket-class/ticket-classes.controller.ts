import { Request, Response } from 'express';

import { TicketClassService } from './ticket-classes.service';
import { TicketClassPayload, UpdateTicketClassPayload } from './ticket-classes.types';
import {
  createdResponse,
  errorResponse,
  paginatedResponse,
  successResponse,
} from '@/utils/response';

const ticketClassService = new TicketClassService();

export class TicketClassController {
  async getAllTicketClasses(req: Request, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit = 10,
        search = '',
        is_all = false,
        sortBy = 'created_at',
        sortOrder = 'desc',
        business_unit_id,
      } = req.query;

      const { ticketClasses, total } = await ticketClassService.getAllTicketClasses({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sortBy: String(sortBy),
        sortOrder: String(sortOrder) as 'asc' | 'desc',
        business_unit_id: business_unit_id ? String(business_unit_id) : null,
      });

      paginatedResponse(
        res,
        ticketClasses,
        Number(page),
        Number(limit),
        Number(total),
        'Ticket classes fetched successfully',
      );
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async getTicketClassById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const ticketClass = await ticketClassService.getTicketClassById(String(id));
      successResponse(res, ticketClass, 'Ticket class found successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async createTicketClass(req: Request, res: Response): Promise<void> {
    try {
      const payload: TicketClassPayload = req.body;
      const ticketClass = await ticketClassService.createTicketClass(payload);
      createdResponse(res, ticketClass, 'Ticket class created successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async updateTicketClass(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateTicketClassPayload = req.body;
      const ticketClass = await ticketClassService.updateTicketClass(String(id), payload);
      successResponse(res, ticketClass, 'Ticket class updated successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async deleteTicketClass(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const ticketClass = await ticketClassService.deleteTicketClass(String(id));
      successResponse(res, ticketClass, 'Ticket class deleted successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }
}

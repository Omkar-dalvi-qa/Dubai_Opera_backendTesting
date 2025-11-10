import { Request, Response } from 'express';

import { TicketTypeService } from './ticket-types.service';
import { TicketTypePayload, UpdateTicketTypePayload } from './ticket-types.types';
import {
  createdResponse,
  errorResponse,
  paginatedResponse,
  successResponse,
} from '@/utils/response';

const ticketTypeService = new TicketTypeService();

export class TicketTypeController {
  async getAllTicketTypes(req: Request, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit = 10,
        search = '',
        is_all = false,
        sortBy = 'created_at',
        sortOrder = 'desc',
      } = req.query;

      const { ticketTypes, total } = await ticketTypeService.getAllTicketTypes({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sortBy: String(sortBy),
        sortOrder: String(sortOrder) as 'asc' | 'desc',
      });

      paginatedResponse(
        res,
        ticketTypes,
        Number(page),
        Number(limit),
        Number(total),
        'Ticket types fetched successfully',
      );
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async getTicketTypeById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const ticketType = await ticketTypeService.getTicketTypeById(String(id));
      successResponse(res, ticketType, 'Ticket type found successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async createTicketType(req: Request, res: Response): Promise<void> {
    try {
      const payload: TicketTypePayload = req.body;
      const ticketType = await ticketTypeService.createTicketType(payload);
      createdResponse(res, ticketType, 'Ticket type created successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async updateTicketType(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateTicketTypePayload = req.body;
      const ticketType = await ticketTypeService.updateTicketType(String(id), payload);
      successResponse(res, ticketType, 'Ticket type updated successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async deleteTicketType(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const ticketType = await ticketTypeService.deleteTicketType(String(id));
      successResponse(res, ticketType, 'Ticket type deleted successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }
}


import { Response, NextFunction } from 'express';
import { TerminalCommandsService } from './terminal-commands.service';
import {
  CreateTerminalCommandPayload,
  UpdateTerminalCommandPayload,
} from './terminal-commands.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const service = new TerminalCommandsService();

export class TerminalCommandsController {
  

  async getById(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { id } = req.params;
    try {
      const item = await service.getById(Number(id));
      res.success(item, 'Terminal command found successfully');
    } catch (err) {
      next(err);
    }
  }

  async create(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const payload: CreateTerminalCommandPayload = req.body;
      const item = await service.create(payload);
      res.created(item, 'Terminal command created successfully');
    } catch (err) {
      next(err);
    }
  }

  async update(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { id } = req.params;
    try {
      const payload: UpdateTerminalCommandPayload = req.body;
      const item = await service.update(Number(id), payload);
      res.success(item, 'Terminal command updated successfully');
    } catch (err) {
      next(err);
    }
  }

  
}

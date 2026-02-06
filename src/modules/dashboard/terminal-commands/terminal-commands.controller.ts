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

  async uploadScreenshot(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const uploadPath = req.body?.upload_path as string;
      const file = req.file;
      if (!uploadPath || typeof uploadPath !== 'string') {
        res.fail('upload_path is required', 400);
        return;
      }
      if (!file?.buffer) {
        res.fail('File is required', 400);
        return;
      }
      const result = await service.uploadScreenshot(uploadPath, file.buffer);
      res.success(result, 'Screenshot uploaded successfully');
    } catch (err) {
      next(err);
    }
  }
}

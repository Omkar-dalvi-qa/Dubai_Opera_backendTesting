import { NextFunction, Response } from 'express';
import { TerminalService } from './terminal.service';
import {
  UpdateTerminalPayload,
  // CreateTerminalPayload,
  // CreateTerminalDevicePayload,
  // UpdateTerminalDevicePayload,
} from './terminal.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const terminalService = new TerminalService();

export class TerminalController {
  // ============================================
  // TERMINAL CRUD OPERATIONS
  // ============================================

  async getAllTerminals(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { terminals, total } = await terminalService.getAllTerminals(req.query, req.user!);

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(terminals.data, 'Terminals fetched successfully');
      } else {
        res.paginated(
          terminals,
          Number(page),
          Number(limit),
          Number(total),
          'Terminals fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllTerminals error:', error);
      next(error);
    }
  }

  async getTerminalById(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { id } = req.params;
    try {
      const terminal = await terminalService.getTerminalById(Number(id));
      res.success(terminal, 'Terminal found successfully');
    } catch (error) {
      console.log('getTerminalById error:', error);
      next(error);
    }
  }

  // async createTerminal(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  //   try {
  //     const terminalData: CreateTerminalPayload = req.body;
  //     const terminal = await terminalService.createTerminal(terminalData);
  //     res.created(terminal, 'Terminal created successfully');
  //   } catch (error) {
  //     console.log('createTerminal error:', error);
  //     next(error);
  //   }
  // }

  async updateTerminal(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const terminalData: UpdateTerminalPayload = req.body;
      const terminal = await terminalService.updateTerminal(Number(id), terminalData);
      res.success(terminal, 'Terminal updated successfully');
    } catch (error) {
      console.log('updateTerminal error:', error);
      next(error);
    }
  }

  async deleteTerminal(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const terminal = await terminalService.deleteTerminal(Number(id));
      res.success(terminal, 'Terminal deleted successfully');
    } catch (error) {
      console.log('deleteTerminal error:', error);
      next(error);
    }
  }

  async deleteTerminalBulk(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const idsParam = req.query['ids'] as string;
      const ids = idsParam
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !Number.isNaN(n));
      if (!ids.length) {
        throw new Error('Valid ids are required');
      }
      const result = await terminalService.deleteTerminalBulk(ids);
      res.success(result, `Terminal(s) deleted successfully (${result.count} deleted)`);
    } catch (error) {
      console.log('deleteTerminalBulk error:', error);
      next(error);
    }
  }




  async getLastActiveTime(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { id } = req.params;
    try {
      const lastActiveTime = await terminalService.getLastActiveTime(Number(id));
      res.success(lastActiveTime, 'Last active time fetched successfully');
    } catch (error) {
      console.log('getLastActiveTime error:', error);
      next(error);
    }
  }
}

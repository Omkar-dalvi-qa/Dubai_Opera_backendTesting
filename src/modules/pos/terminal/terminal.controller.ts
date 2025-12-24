import { Response } from 'express';
import { TerminalService } from './terminal.service';

import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const terminalService = new TerminalService();

export class TerminalController {
  async createTerminal(_req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const terminal = await terminalService.createTerminal();
      res.created(terminal, 'Terminal created successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getTerminalVerificationStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { terminal_code } = req.params;
    try {
      const terminal = await terminalService.getTerminalVerificationStatus(terminal_code);
      res.success(terminal, 'Terminal verification status fetched successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}

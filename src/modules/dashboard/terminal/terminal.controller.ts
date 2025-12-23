import { Response } from 'express';
import { TerminalService } from './terminal.service';
import {
  UpdateTerminalPayload,
  CreateTerminalDevicePayload,
  UpdateTerminalDevicePayload,
  CreateTerminalCommandPayload,
  UpdateTerminalCommandPayload,
} from './terminal.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const terminalService = new TerminalService();

export class TerminalController {
  // ============================================
  // TERMINAL CRUD OPERATIONS
  // ============================================

  async getAllTerminals(req: AuthenticatedRequest, res: Response): Promise<void> {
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
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getTerminalById(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { id } = req.params;
    try {
      const terminal = await terminalService.getTerminalById(Number(id));
      res.success(terminal, 'Terminal found successfully');
    } catch (error) {
      console.log('getTerminalById error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  // async createTerminal(req: AuthenticatedRequest, res: Response): Promise<void> {
  //   try {
  //     const terminalData: CreateTerminalPayload = req.body;
  //     const terminal = await terminalService.createTerminal(terminalData);
  //     res.created(terminal, 'Terminal created successfully');
  //   } catch (error) {
  //     console.log('createTerminal error:', error);
  //     res.fail((error as Error).message || 'Internal server error');
  //   }
  // }

  async updateTerminal(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const terminalData: UpdateTerminalPayload = req.body;
      const terminal = await terminalService.updateTerminal(Number(id), terminalData);
      res.success(terminal, 'Terminal updated successfully');
    } catch (error) {
      console.log('updateTerminal error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteTerminal(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const terminal = await terminalService.deleteTerminal(Number(id));
      res.success(terminal, 'Terminal deleted successfully');
    } catch (error) {
      console.log('deleteTerminal error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  // ============================================
  // TERMINAL DEVICE CRUD OPERATIONS
  // ============================================

  async getAllTerminalDevices(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { terminalDevices, total } = await terminalService.getAllTerminalDevices(req.query);

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(terminalDevices, 'Terminal devices fetched successfully');
      } else {
        res.paginated(
          terminalDevices,
          Number(page),
          Number(limit),
          Number(total),
          'Terminal devices fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllTerminalDevices error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getTerminalDeviceById(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { id } = req.params;
    try {
      const terminalDevice = await terminalService.getTerminalDeviceById(Number(id));
      res.success(terminalDevice, 'Terminal device found successfully');
    } catch (error) {
      console.log('getTerminalDeviceById error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createTerminalDevice(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const terminalDeviceData: CreateTerminalDevicePayload = req.body;
      const terminalDevice = await terminalService.createTerminalDevice(terminalDeviceData);
      res.created(terminalDevice, 'Terminal device created successfully');
    } catch (error) {
      console.log('createTerminalDevice error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateTerminalDevice(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const terminalDeviceData: UpdateTerminalDevicePayload = req.body;
      const terminalDevice = await terminalService.updateTerminalDevice(
        Number(id),
        terminalDeviceData,
      );
      res.success(terminalDevice, 'Terminal device updated successfully');
    } catch (error) {
      console.log('updateTerminalDevice error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteTerminalDevice(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const result = await terminalService.deleteTerminalDevice(Number(id));
      res.success(result, 'Terminal device deleted successfully');
    } catch (error) {
      console.log('deleteTerminalDevice error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  // ============================================
  // TERMINAL COMMAND CRUD OPERATIONS
  // ============================================

  async getAllTerminalCommands(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { terminalCommands, total } = await terminalService.getAllTerminalCommands(req.query);

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(terminalCommands, 'Terminal commands fetched successfully');
      } else {
        res.paginated(
          terminalCommands,
          Number(page),
          Number(limit),
          Number(total),
          'Terminal commands fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllTerminalCommands error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getTerminalCommandById(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { id } = req.params;
    try {
      const terminalCommand = await terminalService.getTerminalCommandById(Number(id));
      res.success(terminalCommand, 'Terminal command found successfully');
    } catch (error) {
      console.log('getTerminalCommandById error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createTerminalCommand(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const terminalCommandData: CreateTerminalCommandPayload = req.body;
      const terminalCommand = await terminalService.createTerminalCommand(terminalCommandData);
      res.created(terminalCommand, 'Terminal command created successfully');
    } catch (error) {
      console.log('createTerminalCommand error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateTerminalCommand(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const terminalCommandData: UpdateTerminalCommandPayload = req.body;
      const terminalCommand = await terminalService.updateTerminalCommand(
        Number(id),
        terminalCommandData,
      );
      res.success(terminalCommand, 'Terminal command updated successfully');
    } catch (error) {
      console.log('updateTerminalCommand error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteTerminalCommand(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const result = await terminalService.deleteTerminalCommand(Number(id));
      res.success(result, 'Terminal command deleted successfully');
    } catch (error) {
      console.log('deleteTerminalCommand error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}

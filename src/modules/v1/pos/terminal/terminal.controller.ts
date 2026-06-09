import { NextFunction, Response } from 'express';
import { TerminalService } from './terminal.service';

import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { CreateTerminalPayload } from './terminal.types';
import { getClientIp } from '@/utils/commonFunctions';

const terminalService = new TerminalService();

export class TerminalController {
  async createTerminal(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const data = req.body;
      const ip_address = getClientIp(req);
      const payload: CreateTerminalPayload = {
        mac_address: data.mac_address,
        ip_address: ip_address,
        // POS app sends `deviceId`; accept `hardware_id` as an alias too.
        hardware_id: data.hardware_id ?? data.deviceId,
        device_name: data.device_name ?? data.deviceName,
        device_os: data.device_os ?? data.deviceOs,
        device_os_version: data.device_os_version ?? data.osVersion,
      };
      const terminal = await terminalService.createTerminal(payload);
      res.created(terminal, 'Terminal created successfully');
    } catch (error) {
      next(error);
    }
  }

  async getTerminalVerificationStatus(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { terminal_code } = req.params;
    try {
      const terminal = await terminalService.getTerminalVerificationStatus(terminal_code);
      res.success(terminal, 'Terminal verification status fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async checkTerminalAlive(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { terminal_code } = req.params;
    try {
      const terminal = await terminalService.checkTerminalAlive(terminal_code);
      res.success(terminal, 'Terminal alive status fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async getTerminalDevices(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { terminal_code } = req.params;
    try {
      const terminal = await terminalService.getTerminalDevices(terminal_code);
      res.success(terminal, 'Terminal devices fetched successfully');
    } catch (error) {
      next(error);
    }
  }
}

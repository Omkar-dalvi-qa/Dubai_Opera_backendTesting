import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { SessionService } from '@/modules/pos/session/session.service';
import { Response } from 'express';

const sessionService = new SessionService();

export class SessionController {
  async getDenomination(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const user = req.user;
      const denominationValues = await sessionService.getDenomination(user);
      res.success(denominationValues, 'Denomination values fetched successfully');
    } catch (error) {
      console.log('getDenominationByCountryId error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async checkSession(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const user = req.user;
      const session = await sessionService.checkSession(user);
      res.success(session, 'Session fetched successfully');
    } catch (error) {
      console.log('getSession error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async startSession(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const payload = req.body;
      const user = req.user;
      const session = await sessionService.startSession(payload, user);
      res.success(session, 'Session started successfully');
    } catch (error) {
      console.log('startSession error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async endSession(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { session_id } = req.params;
      const session = await sessionService.closeSession(session_id ?? '');
      res.success(session, 'Session ended successfully');
    } catch (error) {
      console.log('endSession error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async calculateClosingBalance(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { session_id } = req.params;
      const payload = req.body;
      const session = await sessionService.calculateClosingBalance(session_id ?? '', payload);
      res.success(session, 'Closing balance calculated successfully');
    } catch (error) {
      console.log('calculateClosingBalance error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}

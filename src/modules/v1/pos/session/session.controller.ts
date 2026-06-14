import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { SessionService } from '@/modules/v1/pos/session/session.service';
import { NextFunction, Response } from 'express';

const sessionService = new SessionService();

export class SessionController {
  async checkSession(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user;

      if (!user.is_pos_user) {
        res.fail('User is not a POS user', 403, { code: 'NOT_POS_USER' });
        return;
      }

      if (!user.token_record?.terminal_id) {
        res.fail('Terminal not assigned to the user', 403, { code: 'NO_TERMINAL' });
        return;
      }
      
      const session = await sessionService.checkSession(user);
      res.success(session, 'Session fetched successfully');
    } catch (error) {
      console.log('getSession error:', error);
      next(error);
    }
  }

  async existingSessionCheck(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user;
      const result = await sessionService.existingSessionCheck(user);
      res.success(result, 'Existing active sessions checked');
    } catch (error) {
      console.log('existingSessionCheck error:', error);
      next(error);
    }
  }

  async startSession(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload = req.body;
      const user = req.user;
      const session = await sessionService.startSession(payload, user);
      res.success(session, 'Session started successfully');
    } catch (error) {
      console.log('startSession error:', error);
      next(error);
    }
  }

  async endSession(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user;
      const activeSession = await sessionService.checkSession(user);
      if (!activeSession?.id) {
        throw new Error('No active session was found');
      }
      const { session, close_shift_report } = await sessionService.closeSession(
        Number(activeSession.id),
      );
      res.success(
        { session, close_shift_report },
        'Session ended successfully',
      );
    } catch (error) {
      console.log('endSession error:', error);
      next(error);
    }
  }

  async downloadCloseShiftReportPdf(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const report = req.body as import('./close-shift-report.types').CloseShiftUserReport;
      if (!report?.session_code) {
        res.fail('Close shift report data is required', 400);
        return;
      }

      const pdfBuffer = await sessionService.generateCloseShiftReportPdf(report);
      const filename = `close-shift-${report.session_code}.pdf`;

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(pdfBuffer);
    } catch (error) {
      console.log('downloadCloseShiftReportPdf error:', error);
      next(error);
    }
  }

  // async calculateClosingBalance(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  //   try {
  //     const { session_id } = req.params;
  //     const payload = req.body;
  //     const session = await sessionService.calculateClosingBalance(session_id ?? '', payload);
  //     res.success(session, 'Closing balance calculated successfully');
  //   } catch (error) {
  //     console.log('calculateClosingBalance error:', error);
  //     next(error);
  //   }
  // }
}

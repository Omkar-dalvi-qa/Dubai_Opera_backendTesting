import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { SessionService } from '@/modules/v1/pos/denomination/denomination.service';
import { NextFunction, Response } from 'express';

const sessionService = new SessionService();

export class SessionController {
  async getDenomination(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const user = req.user;
      const denominationValues = await sessionService.getDenomination(user);
      res.success(denominationValues, 'Denomination values fetched successfully');
    } catch (error) {
      console.log('getDenominationByCountryId error:', error);
      next(error);
    }
  }
}

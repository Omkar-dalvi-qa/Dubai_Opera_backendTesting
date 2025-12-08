import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { SessionService } from '@/modules/pos/denomination/denomination.service';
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
}

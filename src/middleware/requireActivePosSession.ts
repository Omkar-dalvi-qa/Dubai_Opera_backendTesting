import { NextFunction, Response, Router } from 'express';

import { AuthenticatedRequest, verifyUserToken } from '@/middleware/authmiddleware';
import { SessionService } from '@/modules/v1/pos/session/session.service';

const sessionService = new SessionService();

/** Same active-session rule as GET check-session / `SessionService.checkSession`. */
export async function requireActivePosSession(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.unauthorized('User not authenticated');
      return;
    }

    const session = await sessionService.checkSession(req.user);
    if (!session) {
      res.fail('No active POS session for this terminal today. Open a session to continue.', 403, {
        code: 'NO_ACTIVE_POS_SESSION',
        redirect_path: '/pos/open-session',
      });
      return;
    }

    next();
  } catch (error) {
    next(error);
  }
}


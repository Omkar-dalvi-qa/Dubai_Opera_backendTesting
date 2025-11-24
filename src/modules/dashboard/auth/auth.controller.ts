import { Request, Response } from 'express';

import { AuthService } from './auth.service';
import { LoginPayload } from './auth.types';

const authService = new AuthService();

export class AuthController {
  async login(req: Request, res: Response): Promise<void> {
    try {
      const payload: LoginPayload = req.body;
      const result = await authService.login(payload);
      res.success(result, 'Login successful');
    } catch (error) {
      console.log('error ====>', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}


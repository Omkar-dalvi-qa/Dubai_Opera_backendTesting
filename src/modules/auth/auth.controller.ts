import { Request, Response, NextFunction } from 'express';

import { AuthService } from './auth.service';
import {
  LoginPayload,
  ForgotPasswordPayload,
  ResetPasswordPayload,
  UserProperty,
} from './auth.types';

const authService = new AuthService();

export class AuthController {
  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload: LoginPayload = req.body;
      const { terminal_code } = req.query;
      const result = await authService.login(payload, (terminal_code as string | null) || null);
      res.success(result, 'Login successful');
    } catch (error) {
      console.log('error ====>', error);
      next(error);
    }
  }

  async forgotPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload: ForgotPasswordPayload = req.body;
      const result = await authService.forgotPassword(payload);
      res.success(result, result.message);
    } catch (error) {
      console.log('error ====>', error);
      res.fail((error as Error).message || 'Internal server error', 500);
    }
  }

  async resetPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload: ResetPasswordPayload = req.body;
      const result = await authService.resetPassword(payload);
      res.success(result, result.message);
    } catch (error) {
      console.log('error ====>', error);
      const errorMessage = (error as Error).message || 'Internal server error';
      const statusCode =
        errorMessage.includes('Invalid') ||
        errorMessage.includes('expired') ||
        errorMessage.includes('already been used')
          ? 400
          : 500;
      res.fail(errorMessage, statusCode);
    }
  }

  async setUserActiveProperties(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload: UserProperty = req.body;
      const token = req.headers.authorization?.split(' ')[1] ?? '';
      const result = await authService.setUserActiveProperties(token, payload);
      res.success(result, result.message);
    } catch (error) {
      console.log('error ====>', error);
      res.fail((error as Error).message || 'Internal server error', 500);
    }
  }

  async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const token = req.headers.authorization?.split(' ')[1] ?? '';
      const result = await authService.logout(token);
      res.success(result, result.message);
    } catch (error) {
      console.log('error ====>', error);
      res.fail((error as Error).message || 'Internal server error', 500);
    }
  }
}

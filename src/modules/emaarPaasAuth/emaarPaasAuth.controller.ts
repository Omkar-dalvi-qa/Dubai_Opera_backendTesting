import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

import { EmaarPaasAuthService } from './emaarPaasAuth.service';
import type {
  EmaarPassAuthorizeUrlQuery,
  EmaarPassLang,
  EmaarPassProfileBody,
  EmaarPassRefreshBody,
  EmaarPassTokenExchangeBody,
} from './emaarPaasAuth.types';

const service = new EmaarPaasAuthService();

type StatePayload = { return_to: string; nonce: string; ts: number };

function redact(value: unknown, keepLast = 6): string {
  if (typeof value !== 'string') return '';
  if (value.length <= keepLast) return '***';
  return `***${value.slice(-keepLast)}`;
}

function getCallbackUrl(req: Request): string {
  const forced = process.env['EMAAR_PASS_REDIRECT_URI']?.trim();
  if (forced) return forced;
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol;
  const host = req.get('host');
  if (!host) throw new Error('Missing Host header');

  return `${proto}://${host}/endpoint/v1/emaar-paas-auth/callback`;
}

function signState(returnTo: string): string {
  const secret = process.env['JWT_SECRET'];
  if (!secret) throw new Error('JWT_SECRET not configured');
  const payload: StatePayload = {
    return_to: returnTo,
    nonce: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    ts: Date.now(),
  };
  return jwt.sign(payload, secret, { expiresIn: '10m' });
}

function verifyState(state: string): StatePayload {
  const secret = process.env['JWT_SECRET'];
  if (!secret) throw new Error('JWT_SECRET not configured');
  const decoded = jwt.verify(state, secret) as unknown;
  if (!decoded || typeof decoded !== 'object') throw new Error('Invalid state');
  const obj = decoded as Partial<StatePayload>;
  if (!obj.return_to || typeof obj.return_to !== 'string') throw new Error('Invalid state');
  return { return_to: obj.return_to, nonce: String(obj.nonce ?? ''), ts: Number(obj.ts ?? 0) };
}

export class EmaarPaasAuthController {
  async getSignInUrl(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const q: EmaarPassAuthorizeUrlQuery = {
        redirect_uri: String(req.query['redirect_uri'] ?? ''),
        state: req.query['state'] !== undefined ? String(req.query['state']) : undefined,
        lang: req.query['lang'] ? (String(req.query['lang']) as EmaarPassLang) : undefined,
      };
      const result = service.getSignInUrl(q);
      res.success(result, 'Sign-in URL generated');
    } catch (error) {
      next(error);
    }
  }

  async getSignUpUrl(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const q: EmaarPassAuthorizeUrlQuery = {
        redirect_uri: String(req.query['redirect_uri'] ?? ''),
        state: req.query['state'] !== undefined ? String(req.query['state']) : undefined,
        lang: req.query['lang'] ? (String(req.query['lang']) as EmaarPassLang) : undefined,
      };
      const result = service.getSignUpUrl(q);
      res.success(result, 'Sign-up URL generated');
    } catch (error) {
      next(error);
    }
  }

  async exchangeCode(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as EmaarPassTokenExchangeBody;
      console.log('[emaar-sso] /token exchangeCode request', {
        has_code: Boolean(body.code),
        code: redact(body.code),
        redirect_uri: body.redirect_uri,
        has_state: Boolean(body.state),
        terminal_code: body.terminal_code ? redact(body.terminal_code, 2) : undefined,
      });
      const result = await service.exchangeAuthorizationCode(body);
      res.success(result, 'Authorization code exchanged');
    } catch (error) {
      next(error);
    }
  }

  async exchangeCodeAndLogin(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as EmaarPassTokenExchangeBody;
      console.log('[emaar-sso] /login exchangeCodeAndLogin request', {
        has_code: Boolean(body.code),
        code: redact(body.code),
        redirect_uri: body.redirect_uri,
        has_state: Boolean(body.state),
        terminal_code: body.terminal_code ? redact(body.terminal_code, 2) : undefined,
      });
      const result = await service.exchangeCodeAndLogin(body);
      res.success(result, 'Login successful');
    } catch (error) {
      next(error);
    }
  }

  async refreshToken(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as EmaarPassRefreshBody;
      const result = await service.refreshAccessToken(body);
      res.success(result, 'Token refreshed');
    } catch (error) {
      next(error);
    }
  }

  async getProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as EmaarPassProfileBody;
      const result = await service.getEmaarUserProfile(body);
      res.success(result, 'Profile retrieved');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Backend-driven start: redirects browser to EmaarPASS login.
   * Frontend should only navigate to this endpoint.
   */
  async startSignIn(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const lang = (req.query['lang'] ? String(req.query['lang']) : 'en') as EmaarPassLang;
      const returnTo = String(req.query['return_to'] ?? '');
      const safeReturnTo = returnTo || process.env['FRONTEND_URL'] || '/';
      const state = signState(safeReturnTo);
      const redirect_uri = getCallbackUrl(req);
      console.log('redirect_uri', redirect_uri);
      const url = service.getSignInUrl({ redirect_uri, state, lang }).url;
      res.redirect(302, url);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Backend-driven start: redirects browser to EmaarPASS register.
   */
  async startSignUp(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const lang = (req.query['lang'] ? String(req.query['lang']) : 'en') as EmaarPassLang;
      const returnTo = String(req.query['return_to'] ?? '');
      const safeReturnTo = returnTo || process.env['FRONTEND_URL'] || '/';
      const state = signState(safeReturnTo);
      const redirect_uri = getCallbackUrl(req);
      const url = service.getSignUpUrl({ redirect_uri, state, lang }).url;
      res.redirect(302, url);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Backend OAuth callback: exchanges code, creates local session, stores EmaarPASS tokens,
   * then redirects to return_to with token + user in URL fragment.
   */
  async callback(req: Request, res: Response): Promise<void> {
    try {
      const code = String(req.query['code'] ?? '');
      const state = String(req.query['state'] ?? '');
      if (!code) {
        res.redirect(302, `${process.env['FRONTEND_URL'] || '/'}?sso_error=missing_code`);
        return;
      }
      const statePayload = state
        ? verifyState(state)
        : { return_to: process.env['FRONTEND_URL'] || '/', nonce: '', ts: 0 };
      const redirect_uri = getCallbackUrl(req);

      console.log('redirect_uri_callback', redirect_uri);

      const result = await service.exchangeCodeAndLogin({ code, redirect_uri, state });

      // Send data back to frontend via fragment (not sent to servers by browsers)
      const token = encodeURIComponent(result.token);
      const user = encodeURIComponent(
        Buffer.from(JSON.stringify(result.user), 'utf8').toString('base64url'),
      );
      const mode = encodeURIComponent(result.mode || '');
      const target = `${statePayload.return_to}#token=${token}&user=${user}&mode=${mode}`;
      res.redirect(302, target);
    } catch (error) {
      // Always redirect back to the frontend with an error, since this endpoint is browser-facing.
      // Avoid leaking sensitive details; keep it short and URL-safe.
      let returnTo = process.env['FRONTEND_URL'] || '/';
      try {
        const state = String(req.query['state'] ?? '');
        if (state) {
          returnTo = verifyState(state).return_to || returnTo;
        }
      } catch {
        // ignore state parse errors; fall back to FRONTEND_URL
      }
      const msg =
        error instanceof Error
          ? error.message
          : typeof error === 'string'
            ? error
            : 'SSO login failed';
      const safeMsg = encodeURIComponent(msg.slice(0, 180));
      res.redirect(302, `${returnTo}?sso_error=${safeMsg}`);
    }
  }
}

import jwt from 'jsonwebtoken';

import { prisma } from '@/config/prisma';
import { config } from '@/config/env';
import { UserDataScope } from '@/types';
import { checkUserDataScope } from '@/utils/commonFunctions';
import { Prisma, terminal_status } from '@prisma/client';

import { AuthService } from '@/modules/auth/auth.service';
import type { LoginResponse, UserProperty } from '@/modules/auth/auth.types';
import type {
  EmaarPassAuthorizeUrlQuery,
  EmaarPassExchangeAndLoginResponse,
  EmaarPassOAuthConfig,
  EmaarPassProfileBody,
  EmaarPassRefreshBody,
  EmaarPassTokenEndpointResponse,
  EmaarPassTokenExchangeBody,
  EmaarPassIdTokenClaims,
} from './emaarPaasAuth.types';

function getOAuthConfig(): EmaarPassOAuthConfig {
  const domain = process.env['EMAAR_PASS_DOMAIN']?.replace(/\/$/, '').trim();
  const clientId = process.env['EMAAR_PASS_CLIENT_ID']?.trim();
  const clientSecret = process.env['EMAAR_PASS_CLIENT_SECRET']?.trim();
  if (!domain || !clientId || !clientSecret) {
    throw new Error(
      'EmaarPASS is not configured. Set EMAAR_PASS_DOMAIN, EMAAR_PASS_CLIENT_ID, and EMAAR_PASS_CLIENT_SECRET.',
    );
  }
  return { domain, clientId, clientSecret };
}

function decodeJwtPayload<T>(token: string): T {
  const parts = token.split('.');
  const payload = parts[1];
  if (!payload) {
    throw new Error('Invalid JWT format');
  }
  const json = Buffer.from(payload, 'base64url').toString('utf8');
  return JSON.parse(json) as T;
}

function buildAuthorizeUrl(
  cfg: EmaarPassOAuthConfig,
  path: 'login' | 'register',
  query: EmaarPassAuthorizeUrlQuery,
): string {
  const lang = query.lang ?? 'en';
  const url = new URL(`${cfg.domain}/${lang}/user/${path}`);
  // EmaarPASS appends OAuth params to `next` using '&'. If `next` doesn't already contain '?',
  // it becomes an invalid URL like:
  //   /en/oauth/authorize&response_type=code&...
  // To prevent "Not Found", ensure `next` includes '?' for both sign-in and sign-up flows.
  // Additionally, include client_id + scope in the register `next` so that verify flow
  // (which appends only a subset of params) still lands on a fully-formed authorize URL.
  url.searchParams.set(
    'next',
    `/${lang}/oauth/authorize?client_id=${encodeURIComponent(cfg.clientId)}&scope=openid`,
  );
  url.searchParams.set('client_id', cfg.clientId);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid');
  url.searchParams.set('redirect_uri', query.redirect_uri);
  if (query.state !== undefined && query.state !== '') {
    url.searchParams.set('state', query.state);
  }

  const nextRaw = url.searchParams.get('next');
  const nextDecoded = nextRaw
    ? (() => {
        try {
          return decodeURIComponent(nextRaw);
        } catch {
          return nextRaw;
        }
      })()
    : '';
  // console.log('EmaarPASS login URL', url.toString());
  if (nextDecoded) {
    // console.log(
    //   'EmaarPASS login URL (decoded next)',
    //   `${url.origin}${url.pathname}?next=${nextDecoded}`,
    // );
  }
  return url.toString();
}

async function postForm(
  url: string,
  body: Record<string, string>,
): Promise<EmaarPassTokenEndpointResponse> {
  const safeKeys = Object.keys(body);
  const safeBody = Object.fromEntries(
    safeKeys.map(k => {
      if (k === 'client_secret') return [k, '***'];
      if (k === 'code') return [k, body[k] ? `***${body[k]!.slice(-6)}` : ''];
      return [k, body[k] ?? ''];
    }),
  ) as Record<string, string>;
  console.log('[emaar-sso] token request', { url, body: safeBody });

  const form = new URLSearchParams(body);
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: form.toString(),
  });
  const text = await res.text();
  console.log('[emaar-sso] token response', { status: res.status, ok: res.ok });
  let json: unknown;
  try {
    json = JSON.parse(text) as unknown;
  } catch {
    throw new Error(
      `EmaarPASS token endpoint returned non-JSON (${res.status}): ${text.slice(0, 200)}`,
    );
  }
  if (!res.ok) {
    const errMsg =
      typeof json === 'object' && json !== null && 'error_description' in json
        ? String((json as { error_description?: string }).error_description)
        : typeof json === 'object' && json !== null && 'message' in json
          ? String((json as { message?: string }).message)
          : text.slice(0, 300);
    throw new Error(`EmaarPASS token request failed (${res.status}): ${errMsg}`);
  }
  return json as EmaarPassTokenEndpointResponse;
}

export class EmaarPaasAuthService {
  private readonly authService = new AuthService();

  getSignInUrl(query: EmaarPassAuthorizeUrlQuery): { url: string } {
    const cfg = getOAuthConfig();
    return { url: buildAuthorizeUrl(cfg, 'login', query) };
  }

  getSignUpUrl(query: EmaarPassAuthorizeUrlQuery): { url: string } {
    const cfg = getOAuthConfig();
    return { url: buildAuthorizeUrl(cfg, 'register', query) };
  }

  async exchangeAuthorizationCode(
    payload: EmaarPassTokenExchangeBody,
  ): Promise<EmaarPassTokenEndpointResponse> {
    const cfg = getOAuthConfig();
    const tokenUrl = `${cfg.domain}/oauth/token`;
    return postForm(tokenUrl, {
      grant_type: 'authorization_code',
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      code: payload.code,
      redirect_uri: payload.redirect_uri,
    });
  }

  async refreshAccessToken(payload: EmaarPassRefreshBody): Promise<EmaarPassTokenEndpointResponse> {
    const cfg = getOAuthConfig();
    const tokenUrl = `${cfg.domain}/oauth/token`;
    return postForm(tokenUrl, {
      grant_type: 'refresh_token',
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      refresh_token: payload.refresh_token,
    });
  }

  async getEmaarUserProfile(payload: EmaarPassProfileBody): Promise<unknown> {
    const cfg = getOAuthConfig();
    const meUrl = `${cfg.domain}/api/v1/user/me`;
    const res = await fetch(meUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${payload.access_token}`,
        Accept: 'application/json',
      },
    });
    const text = await res.text();
    let json: unknown;
    try {
      json = JSON.parse(text) as unknown;
    } catch {
      throw new Error(`EmaarPASS profile returned non-JSON (${res.status}): ${text.slice(0, 200)}`);
    }
    if (!res.ok) {
      throw new Error(`EmaarPASS profile request failed (${res.status})`);
    }
    return json;
  }

  /**
   * Exchanges the authorization code with EmaarPASS, then issues the same app session
   * as password login when a local user exists with a matching verified email.
   */
  async exchangeCodeAndLogin(
    payload: EmaarPassTokenExchangeBody,
  ): Promise<EmaarPassExchangeAndLoginResponse> {
    console.log('[emaar-sso] exchangeCodeAndLogin start', {
      redirect_uri: payload.redirect_uri,
      has_state: Boolean(payload.state),
      code: payload.code ? `***${payload.code.slice(-6)}` : '',
    });
    const emaarTokens = await this.exchangeAuthorizationCode(payload);
    console.log('[emaar-sso] token exchange ok', {
      has_access_token: Boolean(emaarTokens.access_token),
      has_refresh_token: Boolean(emaarTokens.refresh_token),
      has_id_token: Boolean(emaarTokens.id_token),
      token_type: emaarTokens.token_type ?? null,
      expires_in: emaarTokens.expires_in ?? null,
    });
    const now = new Date();
    const emaarExpiresAt =
      typeof emaarTokens.expires_in === 'number'
        ? new Date(now.getTime() + emaarTokens.expires_in * 1000)
        : null;

    let claims: EmaarPassIdTokenClaims | null = null;
    if (emaarTokens.id_token) {
      try {
        claims = decodeJwtPayload<EmaarPassIdTokenClaims>(emaarTokens.id_token);
      } catch {
        claims = null;
      }
    }
    console.log('[emaar-sso] id_token claims parsed', {
      has_claims: Boolean(claims),
      sub_present: Boolean(claims?.sub),
      email_present: Boolean(claims?.email),
    });

    let profile: unknown = null;
    let email = claims?.email?.trim().toLowerCase() ?? null;
    if (!email && emaarTokens.access_token) {
      try {
        profile = await this.getEmaarUserProfile({ access_token: emaarTokens.access_token });
        const profileTyped = profile as {
          email?: string | null;
        };
        email = profileTyped.email?.trim().toLowerCase() ?? null;
      } catch {
        email = null;
      }
    }
    console.log('[emaar-sso] resolved email', { email_present: Boolean(email) });

    if (!email) {
      throw new Error(
        'EmaarPASS did not return an email for this account. Link a verified email in EmaarPASS or create a local user with a known email.',
      );
    }

    // Customer resolution rules:
    // - If customer exists but no SSO auth mapping: create mapping.
    // - If SSO user exists but customer doesn't: create customer then create mapping.
    const customerName =
      `${claims?.first_name ?? ''} ${claims?.last_name ?? ''}`.trim() ||
      (claims?.email
        ? String(claims.email).split('@')[0] || 'EmaarPASS Customer'
        : 'EmaarPASS Customer');
    const customerPhone =
      claims?.phone_number?.trim() ||
      (() => {
        const p = profile as { phone?: string | null; phone_number?: string | null } | null;
        return p?.phone?.trim() || p?.phone_number?.trim() || null;
      })();

    const existingCustomer =
      (await prisma.customer.findFirst({
        where: {
          email: { equals: email, mode: 'insensitive' },
          is_deleted: false,
        },
        select: { id: true, name: true, email: true, phone: true },
      })) ?? null;

    const customer =
      existingCustomer ??
      (await prisma.customer.create({
        data: {
          name: customerName,
          email,
          phone: customerPhone,
          is_active: true,
          is_deleted: false,
        },
        select: { id: true, name: true, email: true, phone: true },
      }));

    console.log('[emaar-sso] customer resolved', {
      created: !existingCustomer,
      customer_id: customer.id,
      email,
    });

    const user = await prisma.users.findFirst({
      where: {
        email: { equals: email, mode: 'insensitive' },
        is_deleted: false,
      },
      select: {
        id: true,
        username: true,
        email: true,
        mobile: true,
        first_name: true,
        last_name: true,
        is_active: true,
        is_verified: true,
        is_pos_user: true,
        is_instructor: true,
        role: {
          select: {
            id: true,
            name: true,
          },
        },
        organization: {
          select: {
            id: true,
            name: true,
            logo_url: true,
            currency_id: true,
          },
        },
        meta: true,
      },
    });
    console.log('[emaar-sso] local user lookup', { found: Boolean(user), email });

    // Always upsert emaar_pass_auth for the customer, regardless of whether a dashboard user exists.
    // NOTE: this requires Prisma client regenerate after schema change (customer_id required + user_id optional).
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (prisma.emaar_pass_auth as any).upsert({
      where: { customer_id: customer.id },
      create: {
        customer_id: customer.id,
        ...(user?.id ? { user_id: user.id } : {}),
        emaar_pass_global_id: claims?.sub ?? null,
        email: email,
        phone_number: claims?.phone_number ?? null,
        first_name: claims?.first_name ?? null,
        last_name: claims?.last_name ?? null,
        access_token: emaarTokens.access_token,
        refresh_token: emaarTokens.refresh_token ?? null,
        id_token: emaarTokens.id_token ?? null,
        token_type: emaarTokens.token_type ?? null,
        expires_in: emaarTokens.expires_in ?? null,
        expires_at: emaarExpiresAt,
        id_token_claims: claims ? (claims as unknown as Prisma.InputJsonValue) : undefined,
        profile: profile ? (profile as unknown as Prisma.InputJsonValue) : undefined,
        is_active: true,
        is_deleted: false,
      },
      update: {
        ...(user?.id ? { user_id: user.id } : {}),
        emaar_pass_global_id: claims?.sub ?? null,
        email: email,
        phone_number: claims?.phone_number ?? null,
        first_name: claims?.first_name ?? null,
        last_name: claims?.last_name ?? null,
        access_token: emaarTokens.access_token,
        refresh_token: emaarTokens.refresh_token ?? null,
        id_token: emaarTokens.id_token ?? null,
        token_type: emaarTokens.token_type ?? null,
        expires_in: emaarTokens.expires_in ?? null,
        expires_at: emaarExpiresAt,
        id_token_claims: claims ? (claims as unknown as Prisma.InputJsonValue) : undefined,
        profile: profile ? (profile as unknown as Prisma.InputJsonValue) : undefined,
        is_active: true,
        is_deleted: false,
      },
    });
    console.log('[emaar-sso] emaar_pass_auth upsert ok', {
      customer_id: customer.id,
      linked_user_id: user?.id ?? null,
    });

    if (!user) {
      throw new Error(
        'No local user account matches this EmaarPASS email. Ask an administrator to create your user with the same email address.',
      );
    }

    if (!user.is_active) {
      throw new Error('Account is inactive. Please contact administrator');
    }

    let terminal_id: number | null = null;
    if (user.is_pos_user) {
      const terminalCode = payload.terminal_code?.trim() || null;
      if (!terminalCode) {
        throw new Error('This terminal is not approved. Contact administrator');
      }
      const terminal = await prisma.terminal.findFirst({
        where: {
          code: terminalCode,
          is_deleted: false,
          status: terminal_status.APPROVED,
          is_active: true,
        },
      });
      if (!terminal) {
        throw new Error('This terminal is not approved. Contact administrator');
      }
      terminal_id = terminal.id;
      const userDataScope: UserDataScope | null = await checkUserDataScope(user.id);
      if (!userDataScope || userDataScope.business_unit.length === 0) {
        throw new Error('User is not assigned to any business unit');
      }
    }

    const secret = config.JWT.SECRET;
    const expiresIn = config.JWT.EXPIRES_IN;
    const token = jwt.sign({ id: user.id }, secret, {
      expiresIn: expiresIn + 'd',
    } as jwt.SignOptions);

    const prevMeta =
      user.meta !== null && typeof user.meta === 'object' && !Array.isArray(user.meta)
        ? (user.meta as Record<string, unknown>)
        : {};
    const meta = claims?.sub != null ? { ...prevMeta, emaar_pass_global_id: claims.sub } : prevMeta;

    await prisma.users.update({
      where: { id: user.id },
      data: {
        last_login: new Date(),
        ...(claims?.sub != null ? { meta: meta as Prisma.InputJsonValue } : {}),
      },
    });

    const userDataScope: UserDataScope | null = await checkUserDataScope(user.id);
    const properties = userDataScope?.properties ?? [];
    const firstProperty = properties[0] ?? null;

    await prisma.token.create({
      data: {
        organization_id: user.organization.id,
        token: token,
        user_id: user.id,
        expires_at: new Date(Date.now() + (expiresIn as unknown as number) * 24 * 60 * 60 * 1000),
        terminal_id: terminal_id,
        currency_id: user.organization.currency_id,
      },
    });

    if (firstProperty) {
      await this.authService.setUserActiveProperties(token, firstProperty as UserProperty);
    }

    const loginResponse: LoginResponse = {
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        mobile: user.mobile,
        first_name: user.first_name,
        last_name: user.last_name,
        is_pos_user: user.is_pos_user,
        role: user.role,
        organization: user.organization,
        properties: properties as UserProperty[],
      },
      mode: config.NODE_ENV,
    };

    return {
      ...loginResponse,
      emaar: {
        access_token: emaarTokens.access_token,
        refresh_token: emaarTokens.refresh_token,
        expires_in: emaarTokens.expires_in,
        id_token: emaarTokens.id_token,
      },
    };
  }
}

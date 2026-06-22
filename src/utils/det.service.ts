import { prisma } from '@/config/prisma';
import { logger, POSTHOG_SEND } from '@/config/logger';

type HttpMethod = 'GET' | 'POST' | 'DELETE';
type DetJson = Record<string, unknown>;

export class DetApiError extends Error {
  readonly statusCode: number;
  readonly detResponse: DetJson;
  readonly method: HttpMethod;
  readonly path: string;

  constructor(method: HttpMethod, path: string, statusCode: number, detResponse: DetJson) {
    super(`DET API request failed: ${method} ${path} (${statusCode})`);
    this.name = 'DetApiError';
    this.statusCode = statusCode;
    this.detResponse = detResponse;
    this.method = method;
    this.path = path;
  }
}

interface RequestOptions {
  body?: DetJson;
  auth?: boolean;
  apiKey?: string;
  organizationId?: number;
}

interface CreateTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope?: string;
}

interface DetCredentials {
  baseUrl: string;
  apiKey: string;
  tokenApiKey: string;
  clientId: string;
  clientSecret: string;
  scope: string;
  grantType: string;
  resource: string;
}

function maskDetHeaders(headers: Record<string, string>): Record<string, string> {
  const masked = { ...headers };
  if (masked['Authorization']) {
    masked['Authorization'] = '[MASKED]';
  }
  return masked;
}

function maskDetUrl(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.searchParams.has('api_key')) {
      parsed.searchParams.set('api_key', '[MASKED]');
    }
    return parsed.toString();
  } catch {
    return url;
  }
}

function detApiFields(path: string, extra?: Record<string, unknown>) {
  const normalizedPath = path.replace(/^\//, '').replace(/\//g, '.') || 'root';
  return {
    ...POSTHOG_SEND,
    imp_log_key: `integration.det.api.${normalizedPath}`,
    module: 'integration' as const,
    operation: 'detApiRequest',
    ...extra,
  };
}

export class DetService {
  private accessToken: string | null = null;
  private tokenType = 'Bearer';
  private tokenScope: string | null = null;
  private tokenExpiresAt = 0;
  private cachedCredentials: DetCredentials | null = null;
  private credentialsLoadedAt = 0;
  private readonly credentialsTtlMs = 60_000;

  private isTokenValid(): boolean {
    return Boolean(this.accessToken) && this.tokenExpiresAt > Date.now() + 30_000;
  }

  private resetTokenCache(): void {
    this.accessToken = null;
    this.tokenType = 'Bearer';
    this.tokenScope = null;
    this.tokenExpiresAt = 0;
  }

  private readSetting(settings: Record<string, unknown>, key: string): string {
    const value = settings[key];
    return typeof value === 'string' ? value.trim() : '';
  }

  private validateCredentials(settings: Record<string, unknown>): DetCredentials {
    const credentials: DetCredentials = {
      baseUrl: this.readSetting(settings, 'DET_BASE_URL'),
      apiKey: this.readSetting(settings, 'DET_API_KEY'),
      tokenApiKey: this.readSetting(settings, 'DET_TOKEN_API_KEY'),
      clientId: this.readSetting(settings, 'DET_CLIENT_ID'),
      clientSecret: this.readSetting(settings, 'DET_CLIENT_SECRET'),
      scope: this.readSetting(settings, 'DET_SCOPE'),
      grantType: this.readSetting(settings, 'DET_GRANT_TYPE'),
      resource: this.readSetting(settings, 'DET_RESOURCE'),
    };

    const missing: string[] = [];
    if (!credentials.baseUrl) missing.push('DET_BASE_URL');
    if (!credentials.apiKey) missing.push('DET_API_KEY');
    if (!credentials.tokenApiKey) missing.push('DET_TOKEN_API_KEY');
    if (!credentials.clientId) missing.push('DET_CLIENT_ID');
    if (!credentials.clientSecret) missing.push('DET_CLIENT_SECRET');
    if (!credentials.scope) missing.push('DET_SCOPE');
    if (!credentials.grantType) missing.push('DET_GRANT_TYPE');
    if (!credentials.resource) missing.push('DET_RESOURCE');

    if (missing.length > 0) {
      throw new Error(`DET integration is missing required settings: ${missing.join(', ')}`);
    }

    return credentials;
  }

  private async loadCredentials(
    organizationId?: number,
    forceRefresh = false,
  ): Promise<DetCredentials> {
    const isCacheFresh =
      !forceRefresh &&
      this.cachedCredentials &&
      Date.now() - this.credentialsLoadedAt < this.credentialsTtlMs;

    if (isCacheFresh) {
      return this.cachedCredentials as DetCredentials;
    }

    const integration = await prisma.integration.findFirst({
      where: {
        title: 'DET',
        is_active: true,
        is_deleted: false,
        ...(organizationId ? { organization_id: organizationId } : {}),
      },
      orderBy: {
        updated_at: 'desc',
      },
    });

    try {
      if (!integration) {
        throw new Error('DET integration is not enabled in organization settings.');
      }

      const settings =
        integration.settings && typeof integration.settings === 'object'
          ? (integration.settings as Record<string, unknown>)
          : null;

      if (!settings) {
        throw new Error('DET integration settings are missing.');
      }

      const credentials = this.validateCredentials(settings);

      const credentialsChanged =
        !this.cachedCredentials ||
        JSON.stringify(this.cachedCredentials) !== JSON.stringify(credentials);

      if (credentialsChanged) {
        this.resetTokenCache();
      }

      this.cachedCredentials = credentials;
      this.credentialsLoadedAt = Date.now();
      return credentials;
    } catch (error) {
      logger.error(
        {
          ...detApiFields('credentials', {
            integration: 'DET',
            organizationId: organizationId ?? null,
          }),
          err: error,
        },
        'DET credentials load failed',
      );
      throw error;
    }
  }

  async createToken(forceRefresh = false, organizationId?: number): Promise<CreateTokenResponse> {
    if (!forceRefresh && this.isTokenValid()) {
      const cachedToken: CreateTokenResponse = {
        access_token: this.accessToken as string,
        token_type: this.tokenType,
        expires_in: Math.max(0, Math.floor((this.tokenExpiresAt - Date.now()) / 1000)),
      };
      if (this.tokenScope) {
        cachedToken.scope = this.tokenScope;
      }
      return cachedToken;
    }

    const credentials = await this.loadCredentials(organizationId, forceRefresh);
    const token = await this.request<CreateTokenResponse>('POST', '/adfs/oauth2/token', {
      auth: false,
      apiKey: credentials.tokenApiKey,
      body: {
        client_id: credentials.clientId,
        client_secret: credentials.clientSecret,
        scope: credentials.scope,
        grant_type: credentials.grantType,
        resource: credentials.resource,
      },
      organizationId,
    });

    this.accessToken = token.access_token;
    this.tokenType = token.token_type || 'bearer';
    this.tokenScope = token.scope ?? null;
    this.tokenExpiresAt = Date.now() + token.expires_in * 1000;

    return token;
  }

  async getAccessToken(forceRefresh = false, organizationId?: number): Promise<string> {
    if (!forceRefresh && this.isTokenValid()) {
      return this.accessToken as string;
    }
    const token = await this.createToken(forceRefresh, organizationId);
    return token.access_token;
  }

  async getPerformanceMap(performanceCode: string, organizationId?: number): Promise<DetJson> {
    return this.request<DetJson>('GET', `/performances/${performanceCode}/map`, { organizationId });
  }

  async getPerformancePrices(performanceCode: string, organizationId?: number): Promise<DetJson> {
    return this.request<DetJson>('GET', `/performances/${performanceCode}/prices`, {
      organizationId,
    });
  }

  async getPerformanceAvailabilities(
    performanceCode: string,
    organizationId?: number,
  ): Promise<DetJson> {
    return this.request<DetJson>('GET', `/performances/${performanceCode}/availabilities`, {
      organizationId,
    });
  }

  async createBasket(payload: DetJson): Promise<DetJson> {
    return this.request<DetJson>('POST', '/baskets', { body: payload });
  }

  async addBasketItem(
    basketId: string | number,
    payload: DetJson,
    organizationId?: number,
  ): Promise<DetJson> {
    return this.request<DetJson>('POST', `/baskets/${basketId}/offers`, {
      body: payload,
      organizationId,
    });
  }

  async createCustomer(payload: DetJson): Promise<DetJson> {
    return this.request<DetJson>('POST', '/customers', { body: payload });
  }

  async viewBasket(basketId: string | number, organizationId?: number): Promise<DetJson> {
    return this.request<DetJson>('GET', `/baskets/${basketId}`, { organizationId });
  }

  async deleteBasket(basketId: string | number, organizationId?: number): Promise<DetJson> {
    return this.request<DetJson>('DELETE', `/baskets/${basketId}`, { organizationId });
  }

  async purchaseBasket(basketId: string | number, payload: DetJson): Promise<DetJson> {
    return this.request<DetJson>('POST', `/baskets/${basketId}/purchase`, { body: payload });
  }

  async viewOrder(orderId: string | number, organizationId?: number): Promise<DetJson> {
    return this.request<DetJson>('GET', `/orders/${orderId}`, { organizationId });
  }

  async refundOrder(orderId: string | number, payload: DetJson): Promise<DetJson> {
    return this.request<DetJson>('POST', `/orders/${orderId}/reverse`, { body: payload });
  }

  async refundOrderPartial(
    orderId: string | number,
    refundId: string,
    payload: DetJson,
    organizationId?: number,
  ): Promise<DetJson> {
    return this.request<DetJson>('POST', `/orders/${orderId}/${refundId}`, {
      body: payload,
      organizationId,
    });
  }

  private async request<T>(
    method: HttpMethod,
    path: string,
    options: RequestOptions = {},
  ): Promise<T> {
    const { body, auth = true, apiKey, organizationId } = options;

    const credentials = await this.loadCredentials(organizationId);
    const resolvedApiKey = apiKey || credentials.apiKey;
    const url = new URL(path, credentials.baseUrl);
    url.searchParams.set('api_key', resolvedApiKey);
    const maskedUrl = maskDetUrl(url.toString());

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (auth) {
      const token = await this.getAccessToken(false, organizationId);
      headers['Authorization'] = `Bearer ${token}`;
    }

    const requestInit: RequestInit = {
      method,
      headers,
    };
    if (body) {
      requestInit.body = JSON.stringify(body);
    }

    const requestLog = {
      ...detApiFields(path, {
        integration: 'DET',
        method,
        path,
        url: maskedUrl,
        organizationId: organizationId ?? null,
      }),
      detRequest: {
        headers: maskDetHeaders(headers),
        body: body ?? null,
      },
    };

    logger.info(requestLog, 'DET API request');

    try {
      const response = await fetch(url.toString(), requestInit);
      const text = await response.text();
      const parsedBody = this.tryParseResponseBody<T>(text);

      if (!response.ok) {
        const apiError = new DetApiError(
          method,
          path,
          response.status,
          parsedBody as unknown as DetJson,
        );
        const errorPayload = {
          ...requestLog,
          status: response.status,
          detResponse: parsedBody as unknown as Record<string, unknown>,
          err: apiError,
        };
        logger.error(errorPayload, 'DET API request failed');
        throw apiError;
      }

      logger.info(
        {
          ...detApiFields(path, {
            integration: 'DET',
            method,
            path,
            url: maskedUrl,
            organizationId: organizationId ?? null,
            status: response.status,
          }),
          detResponse: parsedBody as unknown as Record<string, unknown>,
        },
        'DET API response',
      );

      return parsedBody;
    } catch (error) {
      if (error instanceof DetApiError) {
        throw error;
      }

      logger.error(
        {
          ...requestLog,
          err: error,
        },
        'DET API request error',
      );
      throw error;
    }
  }

  private tryParseResponseBody<T>(text: string): T {
    if (!text) {
      return {} as T;
    }

    try {
      return JSON.parse(text) as T;
    } catch {
      return { raw: text } as unknown as T;
    }
  }
}

export const detService = new DetService();

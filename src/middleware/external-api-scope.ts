import { Request } from 'express';
import type { ApiAccessMode } from '@/modules/v1/dashboard/sale-channel/sale-channel.types';

const EXTERNAL_API_PREFIX = '/endpoint/v1/external';

type AllowedRoute = {
  method: string;
  pattern: RegExp;
};

/** Sellable external API whitelist (method + path under /endpoint/v1/external). */
const EXTERNAL_MODE_ALLOWED_ROUTES: AllowedRoute[] = [
  { method: 'GET', pattern: /^\/products\/?$/ },
  { method: 'GET', pattern: /^\/products\/(?!get-events-list)[^/]+\/?$/ },
  { method: 'GET', pattern: /^\/products\/(?!get-events-list)[^/]+\/schedules\/?$/ },
  { method: 'GET', pattern: /^\/seat-layout\/[^/]+\/?$/ },
  { method: 'GET', pattern: /^\/seat-layout\/by-schedule\/[^/]+\/?$/ },
  { method: 'GET', pattern: /^\/seat-layout\/schedule\/[^/]+\/?$/ },
  { method: 'POST', pattern: /^\/booking\/reserve\/?$/ },
  { method: 'GET', pattern: /^\/booking\/reservation\/[^/]+\/?$/ },
  { method: 'POST', pattern: /^\/booking\/checkout\/?$/ },
  { method: 'GET', pattern: /^\/booking\/transaction\/[^/]+\/?$/ },
  { method: 'PUT', pattern: /^\/booking\/extend\/[^/]+\/?$/ },
];

export function normalizeExternalPath(originalUrl: string): string {
  const pathOnly = originalUrl.split('?')[0] ?? originalUrl;
  const idx = pathOnly.indexOf(EXTERNAL_API_PREFIX);
  if (idx === -1) {
    return pathOnly;
  }
  const suffix = pathOnly.slice(idx + EXTERNAL_API_PREFIX.length);
  if (!suffix || suffix === '/') {
    return '/';
  }
  return suffix.endsWith('/') && suffix.length > 1 ? suffix.slice(0, -1) : suffix;
}

export function resolveApiAccessMode(
  mode: ApiAccessMode | null | undefined,
): ApiAccessMode {
  return mode === 'EXTERNAL' ? 'EXTERNAL' : 'ALL';
}

export function isExternalApiAllowed(method: string, path: string): boolean {
  const normalizedMethod = method.toUpperCase();
  const normalizedPath = path === '' ? '/' : path;

  return EXTERNAL_MODE_ALLOWED_ROUTES.some(
    route =>
      route.method === normalizedMethod && route.pattern.test(normalizedPath),
  );
}

export function isExternalApiRequestAllowed(
  apiAccessMode: ApiAccessMode,
  method: string,
  originalUrl: string,
): boolean {
  if (apiAccessMode !== 'EXTERNAL') {
    return true;
  }
  const path = normalizeExternalPath(originalUrl);
  return isExternalApiAllowed(method, path);
}

export function isExternalApiRequestAllowedForReq(
  apiAccessMode: ApiAccessMode,
  req: Pick<Request, 'method' | 'originalUrl'>,
): boolean {
  return isExternalApiRequestAllowed(apiAccessMode, req.method, req.originalUrl);
}

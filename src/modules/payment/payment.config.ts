export type UpgPaymentConfig = {
  baseUrl: string;
  apiKey: string;
  appKey: string;
  language?: string;
  country?: string;
  browser?: string;
  clientIp?: string;
  device?: string;
  os?: string;
  osVersion?: string;
  appVersion?: string;
};

export function getUpgConfig(): UpgPaymentConfig {
  const baseUrl = String(process.env['UPG_BASE_URL'] ?? 'https://apidev.emaar.com/pgs').trim();
  const apiKey = String(process.env['UPG_API_KEY'] ?? '').trim();
  const appKey = String(process.env['UPG_APP_KEY'] ?? '').trim();

  if (!apiKey) {
    throw new Error('UPG_API_KEY is required');
  }
  if (!appKey) {
    throw new Error('UPG_APP_KEY is required');
  }

  return {
    baseUrl,
    apiKey,
    appKey,
    language: process.env['UPG_LANGUAGE'] ? String(process.env['UPG_LANGUAGE']).trim() : undefined,
    country: process.env['UPG_COUNTRY'] ? String(process.env['UPG_COUNTRY']).trim() : undefined,
    browser: process.env['UPG_BROWSER'] ? String(process.env['UPG_BROWSER']).trim() : undefined,
    clientIp: process.env['UPG_CLIENT_IP'] ? String(process.env['UPG_CLIENT_IP']).trim() : undefined,
    device: process.env['UPG_DEVICE'] ? String(process.env['UPG_DEVICE']).trim() : undefined,
    os: process.env['UPG_OS'] ? String(process.env['UPG_OS']).trim() : undefined,
    osVersion: process.env['UPG_OS_VERSION']
      ? String(process.env['UPG_OS_VERSION']).trim()
      : undefined,
    appVersion: process.env['UPG_APP_VERSION']
      ? String(process.env['UPG_APP_VERSION']).trim()
      : undefined,
  };
}


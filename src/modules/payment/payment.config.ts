import { prisma } from '@/config/prisma';

export type UpgPaymentConfig = {
  baseUrl: string;
  apiKey: string;
  appKey: string;
  language?: string;
  country?: string;
  appVersion?: string;
  pos_success_url?: string;
  pos_failure_url?: string;
  web_success_url?: string;
  web_failure_url?: string;
  callback_url?: string;
  payment_type?: string;
  rsa_public_key?: string;
  currency?: string;
};

type NoonPaymentSettingMeta = Partial<UpgPaymentConfig>;

function parseNoonPaymentMeta(meta: unknown): NoonPaymentSettingMeta {
  if (meta == null || typeof meta !== 'object' || Array.isArray(meta)) return {};
  return meta as NoonPaymentSettingMeta;
}

async function readBuSettingMeta(
  businessUnitId: number,
  key: string,
): Promise<NoonPaymentSettingMeta> {
  const row = await prisma.business_unit_setting.findFirst({
    where: {
      business_unit_id: businessUnitId,
      setting_key: key as any,
      is_deleted: false,
      is_active: true,
    },
    select: { setting_metadata: true },
  });

  return parseNoonPaymentMeta(row?.setting_metadata);
}

/** Loads UPG/Noon config from `business_unit_setting` for a business unit. */
export async function getUpgConfig(businessUnitId: number): Promise<UpgPaymentConfig> {
  if (!Number.isFinite(businessUnitId) || businessUnitId <= 0) {
    throw new Error('businessUnitId must be a positive number');
  }

  // Base payment config can live under either key; we merge with POS/WEB URLs.
  const pos = await readBuSettingMeta(businessUnitId, 'UPG_NOON_PAYMENT_POS');
  if (!pos) {
    throw new Error('UPG_NOON_PAYMENT_POS is not set');
  }

  const baseUrl = String(pos.baseUrl);
  const apiKey = String(pos.apiKey);
  const appKey = String(pos.appKey);
  const callback_url = String(pos.callback_url);
  const payment_type = String(pos.payment_type);

  if (!baseUrl) throw new Error('UPG baseUrl is required (set in BU settings or UPG_BASE_URL)');
  if (!apiKey) throw new Error('UPG apiKey is required (set in BU settings or UPG_API_KEY)');
  if (!appKey) throw new Error('UPG appKey is required (set in BU settings or UPG_APP_KEY)');
  if (!callback_url)
    throw new Error('UPG callback_url is required (set in BU settings or UPG_CALLBACK_URL)');
  if (!payment_type)
    throw new Error('UPG payment_type is required (set in BU settings or UPG_PAYMENT_TYPE)');
  const rsaPublicKey =
    (pos as any).rsa_public_key
      ? String((pos as any).rsa_public_key).trim()
      : (process.env['UPG_RSA_PUBLIC_KEY'] ?? '').trim();

  return {
    baseUrl,
    apiKey,
    appKey,
    callback_url,
    payment_type,
    language: pos.language ? String(pos.language).trim() : undefined,
    country: pos.country ? String(pos.country).trim() : undefined,
    appVersion: pos.appVersion ? String(pos.appVersion).trim() : undefined,
    pos_success_url: pos.pos_success_url ? String(pos.pos_success_url).trim() : undefined,
    pos_failure_url: pos.pos_failure_url ? String(pos.pos_failure_url).trim() : undefined,
    web_success_url: pos.web_success_url ? String(pos.web_success_url).trim() : undefined,
    web_failure_url: pos.web_failure_url ? String(pos.web_failure_url).trim() : undefined,
    rsa_public_key: rsaPublicKey || undefined,
    currency: (pos as any).currency ? String((pos as any).currency).trim() : 'AED',
  };
}

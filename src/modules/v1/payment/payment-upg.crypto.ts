import { AppError } from '@/middleware/errorHandler';
import { constants, publicEncrypt } from 'crypto';

function getUpgRsaPublicKeyPem(): string {
  const raw = String(process.env['UPG_RSA_PUBLIC_KEY'] ?? '').trim();
  if (!raw) {
    throw new AppError('UPG_RSA_PUBLIC_KEY is required to generate upg_hash', 500);
  }

  if (raw.includes('BEGIN PUBLIC KEY')) {
    const begin = '-----BEGIN PUBLIC KEY-----';
    const end = '-----END PUBLIC KEY-----';
    const body = raw.replace(begin, '').replace(end, '').replace(/\s+/g, '');
    const wrapped = body.match(/.{1,64}/g)?.join('\n') ?? body;
    return `${begin}\n${wrapped}\n${end}`;
  }

  const normalized = raw.replace(/\s+/g, '');
  const wrapped = normalized.match(/.{1,64}/g)?.join('\n') ?? normalized;
  return `-----BEGIN PUBLIC KEY-----\n${wrapped}\n-----END PUBLIC KEY-----`;
}

export function isUpgEncryptionConfigured(): boolean {
  return Boolean(String(process.env['UPG_RSA_PUBLIC_KEY'] ?? '').trim());
}

export function rsaEncryptUpg(plainText: string): string {
  const encrypted = publicEncrypt(
    {
      key: getUpgRsaPublicKeyPem(),
      padding: constants.RSA_PKCS1_PADDING,
    },
    Buffer.from(plainText, 'utf8'),
  );
  return encrypted.toString('base64');
}

export function buildUpgHashPayload(
  appKey: string,
  orderId: string,
  totalAmount: string,
  paymentType: string,
  customerIdentifier?: string,
): string {
  const parts = [appKey, orderId, totalAmount, paymentType];
  if (customerIdentifier) {
    parts.push(customerIdentifier);
  }
  return parts.join('|');
}

export function generateUpgHash(
  appKey: string,
  orderId: string,
  totalAmount: string,
  paymentType: string,
  customerIdentifier: string,
): string {
  const hashPayload = buildUpgHashPayload(
    appKey,
    orderId,
    totalAmount,
    paymentType,
    customerIdentifier,
  );
  return rsaEncryptUpg(hashPayload);
}

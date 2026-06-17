import { AppError } from '@/middleware/errorHandler';
import { createPublicKey, publicEncrypt, constants } from 'crypto';

export type BuildUpgHashArgs = {
  appKey: string;
  orderId: string;
  totalAmount: string;
  paymentType: string;
  customerIdentifier?: string;
};

function normalizeUpgRsaPublicKeyPem(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new AppError('UPG_RSA_PUBLIC_KEY is required to generate upg_hash', 500);
  }

  const begin = '-----BEGIN PUBLIC KEY-----';
  const end = '-----END PUBLIC KEY-----';

  if (trimmed.includes(begin)) {
    const start = trimmed.indexOf(begin) + begin.length;
    const endIdx = trimmed.indexOf(end);
    const body = trimmed.slice(start, endIdx >= 0 ? endIdx : undefined).replace(/\s+/g, '');
    const wrapped = body.match(/.{1,64}/g)?.join('\n') ?? body;
    return `${begin}\n${wrapped}\n${end}`;
  }

  const normalized = trimmed.replace(/\s+/g, '');
  const wrapped = normalized.match(/.{1,64}/g)?.join('\n') ?? normalized;
  return `${begin}\n${wrapped}\n${end}`;
}

export function buildUpgHashPlaintext(args: BuildUpgHashArgs): string {
  const parts = [
    String(args.appKey).trim(),
    String(args.orderId).trim(),
    String(args.totalAmount).trim(),
    String(args.paymentType).trim(),
  ];

  const customerIdentifier = String(args.customerIdentifier ?? '').trim();
  if (customerIdentifier) {
    parts.push(customerIdentifier);
  }

  return parts.join('|');
}

export function encryptUpgHash(args: BuildUpgHashArgs): string {
  const rsaKey = normalizeUpgRsaPublicKeyPem(String(process.env['UPG_RSA_PUBLIC_KEY'] ?? ''));
  const plaintext = buildUpgHashPlaintext(args);
  const publicKey = createPublicKey(rsaKey);
  const encrypted = publicEncrypt(
    { key: publicKey, padding: constants.RSA_PKCS1_PADDING },
    Buffer.from(plaintext, 'utf8'),
  );
  return encrypted.toString('base64');
}

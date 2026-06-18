import { AppError } from '@/middleware/errorHandler';
import { createCipheriv, createHash, createPublicKey, publicEncrypt, constants } from 'crypto';

export type BuildUpgHashArgs = {
  appKey: string;
  orderId: string;
  totalAmount: string;
  paymentType: string;
  customerIdentifier?: string;
};

type UpgHashCipher = 'rsa' | 'rsa-oaep' | 'aes';

function resolveUpgHashCipher(): UpgHashCipher {
  const mode = String(process.env['UPG_HASH_CIPHER'] ?? '').trim().toLowerCase();
  if (!mode) {
    return 'rsa';
  }
  if (mode === 'aes') {
    return 'aes';
  }
  if (mode === 'rsa-oaep' || mode === 'oaep') {
    return 'rsa-oaep';
  }
  return 'rsa';
}

function hasUpgRsaPubKey(): boolean {
  return Boolean(String(process.env['UPG_RSA_PUB_KEY'] ?? '').trim());
}

function normalizeUpgRsaPublicKeyPem(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new AppError('UPG_RSA_PUB_KEY is required to generate upg_hash', 500);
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
  return [
    String(args.appKey).trim(),
    String(args.orderId).trim(),
    String(args.totalAmount).trim(),
    String(args.paymentType).trim(),
    String(args.customerIdentifier ?? '').trim(),
  ].join('|');
}

function encryptUpgHashAes(plaintext: string, appKey: string): string {
  const key = createHash('sha256').update(appKey, 'utf8').digest();
  const iv = createHash('md5').update(appKey, 'utf8').digest();
  const cipher = createCipheriv('aes-256-cbc', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  return encrypted.toString('base64');
}

export function encryptUpgHash(args: BuildUpgHashArgs): string {
  const plaintext = buildUpgHashPlaintext(args);
  let cipher = resolveUpgHashCipher();

  if (cipher === 'aes' && !String(args.appKey ?? '').trim()) {
    cipher = 'rsa';
  }

  if (cipher === 'aes') {
    return encryptUpgHashAes(plaintext, String(args.appKey).trim());
  }

  if (!hasUpgRsaPubKey()) {
    return '';
  }

  const rsaKey = normalizeUpgRsaPublicKeyPem(String(process.env['UPG_RSA_PUB_KEY'] ?? ''));
  const publicKey = createPublicKey(rsaKey);
  const padding =
    cipher === 'rsa-oaep' ? constants.RSA_PKCS1_OAEP_PADDING : constants.RSA_PKCS1_PADDING;
  const encrypted = publicEncrypt({ key: publicKey, padding }, Buffer.from(plaintext, 'utf8'));
  return encrypted.toString('base64');
}

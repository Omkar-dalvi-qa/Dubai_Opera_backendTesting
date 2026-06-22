/**
 * Helpers for PostHog / OTLP wide-event logging.
 * Only scalar values should be emitted — no raw objects or response bodies.
 */

export type ScalarLogValue = string | number | boolean;

export type WideEventAttributes = Record<string, ScalarLogValue | null | undefined>;

export function toWideScalars(input: Record<string, unknown>): WideEventAttributes {
  const out: WideEventAttributes = {};
  for (const [key, value] of Object.entries(input)) {
    if (value == null) continue;
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      out[key] = value;
    }
  }
  return out;
}

export function wideErrorType(error: unknown): string {
  if (error instanceof Error) return error.name || 'Error';
  return typeof error;
}

export function wideErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

export function gatewayPathFromUrl(url: string): string {
  try {
    return new URL(url).pathname;
  } catch {
    return url;
  }
}

export function truncateScalar(value: unknown, maxLen = 200): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.length > maxLen ? `${trimmed.slice(0, maxLen)}…` : trimmed;
}

export function paymentStatusFromGateway(json: unknown): string | undefined {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return undefined;
  const record = json as Record<string, unknown>;
  const raw = record['paymentStatus'] ?? record['PaymentStatus'] ?? record['status'];
  return typeof raw === 'string' ? raw : undefined;
}

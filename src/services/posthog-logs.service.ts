import { config } from '@/config/env';
import { logs, SeverityNumber } from '@opentelemetry/api-logs';
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { NodeSDK } from '@opentelemetry/sdk-node';
import { SimpleLogRecordProcessor } from '@opentelemetry/sdk-logs';
import { PostHog } from 'posthog-node';

function isPosthogEnabled(): boolean {
  return config.IS_PRODUCTION;
}

function isPosthogDebug(): boolean {
  return (process.env['POSTHOG_DEBUG'] ?? '').trim().toLowerCase() === 'true';
}

/** Avoid importing `@/config/logger` — it forwards to this service (circular). */
function logPosthog(
  level: 'info' | 'warn' | 'error' | 'debug',
  message: string,
  meta?: Record<string, unknown>,
): void {
  if (level === 'debug' && !isPosthogDebug()) return;
  const line = meta ? `${message} ${JSON.stringify(meta)}` : message;
  const prefixed = `[posthog] ${line}`;
  if (level === 'error') {
    console.error(prefixed);
  } else if (level === 'warn') {
    console.warn(prefixed);
  } else {
    console.log(prefixed);
  }
}

type PosthogConfig = {
  host: string;
  token: string;
  projectId: string;
};

let sdk: NodeSDK | null = null;
let posthogLogger: ReturnType<typeof logs.getLogger> | null = null;
let posthogClient: PostHog | null = null;
let projectId = '';
let configSource: 'db' | 'env' | null = null;
let initDone = false;
let initPromise: Promise<void> | null = null;
let exceptionHandlersInstalled = false;

function stripEnvQuotes(value: string): string {
  return value.trim().replace(/^['"]|['"]$/g, '');
}

function getStringSetting(settings: Record<string, unknown>, key: string): string {
  const value = settings[key];
  return typeof value === 'string' ? value.trim() : '';
}

function toLogsUrl(host: string): string {
  const normalized = host.trim().replace(/\/+$/, '');
  if (normalized.endsWith('/i/v1/logs')) {
    return normalized;
  }
  return `${normalized}/i/v1/logs`;
}

function loadPosthogConfigFromEnv(): PosthogConfig | null {
  const host = stripEnvQuotes(process.env['POSTHOG_HOST'] ?? 'https://us.i.posthog.com');
  const token = stripEnvQuotes(process.env['POSTHOG_TOKEN'] ?? '');
  const projectIdSetting = stripEnvQuotes(process.env['POSTHOG_PROJECT_ID'] ?? 'nuvio-backend');
  if (!token) return null;
  return { host, token, projectId: projectIdSetting };
}

async function loadPosthogConfigFromDb(): Promise<PosthogConfig | null> {
  try {
    const { prisma } = await import('@/config/prisma');
    const integration = await prisma.integration.findFirst({
      where: {
        title: 'PostHog',
        is_active: true,
        is_deleted: false,
      },
      orderBy: {
        updated_at: 'desc',
      },
    });

    if (!integration?.settings || typeof integration.settings !== 'object') {
      return null;
    }

    const settings = integration.settings as Record<string, unknown>;
    const host = getStringSetting(settings, 'API_HOST_URL');
    const token = getStringSetting(settings, 'API_TOKEN');
    const projectIdSetting = getStringSetting(settings, 'PROJECT_ID');

    if (!host || !token) {
      return null;
    }

    return {
      host,
      token,
      projectId: projectIdSetting || 'nuvio-backend',
    };
  } catch {
    return null;
  }
}

async function resolvePosthogConfig(): Promise<PosthogConfig | null> {
  const fromDb = await loadPosthogConfigFromDb();
  if (fromDb) {
    configSource = 'db';
    return fromDb;
  }

  const fromEnv = loadPosthogConfigFromEnv();
  if (fromEnv) {
    configSource = 'env';
    return fromEnv;
  }

  configSource = null;
  return null;
}

async function ensureInitialized(): Promise<void> {
  if (!isPosthogEnabled()) {
    initDone = true;
    return;
  }
  if (initDone) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const cfg = await resolvePosthogConfig();
    if (!cfg) {
      initDone = true;
      logPosthog(
        'warn',
        'PostHog not sending — missing config (set POSTHOG_TOKEN or active DB integration)',
      );
      return;
    }

    projectId = cfg.projectId;
    sdk = new NodeSDK({
      resource: resourceFromAttributes({
        'service.name': 'nuvio-backend',
      }),
      logRecordProcessors: [
        new SimpleLogRecordProcessor(
          new OTLPLogExporter({
            url: toLogsUrl(cfg.host),
            headers: {
              Authorization: `Bearer ${cfg.token}`,
            },
          }),
        ),
      ],
    });

    sdk.start();
    posthogLogger = logs.getLogger('nuvio-backend');
    posthogClient = new PostHog(cfg.token, {
      host: cfg.host.trim().replace(/\/+$/, ''),
      flushAt: 1,
      flushInterval: 0,
    });
    initDone = true;
    logPosthog('info', 'PostHog ready to send', {
      host: cfg.host,
      projectId: cfg.projectId,
      configSource,
    });
  })();

  await initPromise;
}

/** Call after database is connected so integration settings can be loaded. */
export async function initPosthogLogs(): Promise<void> {
  if (!isPosthogEnabled()) {
    logPosthog('info', 'PostHog disabled — not sending');
    return;
  }
  await ensureInitialized();
  if (posthogLogger) {
    emitPosthogLogSync('info', { source: 'server' }, 'PostHog logs initialized');
    logPosthog('info', 'PostHog OTLP logs channel ready');
  } else if (!posthogClient) {
    logPosthog('warn', 'PostHog not sending — client failed to initialize');
  }
}

const SEARCHABLE_ID_FIELDS: ReadonlyArray<{ label: string; keys: readonly string[] }> = [
  { label: 'reservationId', keys: ['reservationId', 'reservation_id'] },
  { label: 'orderId', keys: ['orderId', 'order_id'] },
  { label: 'orderNumber', keys: ['orderNumber', 'order_number'] },
];

/** Appends searchable business ids to PostHog log bodies (local log messages stay unchanged). */
export function augmentPosthogMessage(
  message: string | undefined,
  payload: Record<string, unknown>,
): string {
  const parts: string[] = [];
  for (const { label, keys } of SEARCHABLE_ID_FIELDS) {
    for (const key of keys) {
      const value = payload[key];
      if (value == null || value === '') continue;
      const str = String(value).trim();
      if (str) {
        parts.push(`${label} ${str}`);
        break;
      }
    }
  }
  const suffix = parts.join(' ');
  const base = (message ?? '').trim();
  if (!suffix) return base;
  return base ? `${base} ${suffix}` : suffix;
}

function summarizeExceptionMeta(properties: Record<string, unknown>): Record<string, unknown> {
  return {
    source: properties['source'],
    module: properties['module'],
    imp_log_key: properties['imp_log_key'],
    operation: properties['operation'],
  };
}

export async function capturePosthogException(
  error: unknown,
  properties: Record<string, unknown> = {},
  distinctId = 'server',
): Promise<void> {
  const meta = summarizeExceptionMeta(properties);

  if (!isPosthogEnabled()) {
    logPosthog('debug', 'Exception not sent — PostHog disabled', meta);
    return;
  }

  try {
    await ensureInitialized();
    if (!posthogClient) {
      logPosthog('warn', 'Exception not sent — PostHog client unavailable', meta);
      return;
    }

    const logMessage = augmentPosthogMessage(undefined, properties);
    await posthogClient.captureExceptionImmediate(error, distinctId, {
      project_id: projectId,
      ...properties,
      ...(logMessage ? { log_message: logMessage } : {}),
    });

    logPosthog('info', 'Exception sent to PostHog', { distinctId, ...meta });
  } catch (err) {
    logPosthog('error', 'Exception not sent — PostHog request failed', {
      distinctId,
      ...meta,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

export async function installPosthogExceptionHandlers(): Promise<void> {
  if (!isPosthogEnabled()) return;
  if (exceptionHandlersInstalled) return;
  exceptionHandlersInstalled = true;

  process.on('uncaughtException', err => {
    void capturePosthogException(err, { source: 'process', handler: 'uncaughtException' });
  });

  process.on('unhandledRejection', reason => {
    void capturePosthogException(reason, { source: 'process', handler: 'unhandledRejection' });
  });
}

function normalizeAttributes(
  input: Record<string, unknown>,
): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  Object.entries(input).forEach(([k, v]) => {
    if (v == null) return;
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
      out[k] = v;
      return;
    }
    try {
      out[k] = JSON.stringify(v);
    } catch {
      out[k] = String(v);
    }
  });
  return out;
}

function severityForLevel(level: 'info' | 'warn' | 'error' | 'debug'): {
  severityNumber: SeverityNumber;
  severityText: string;
} {
  switch (level) {
    case 'error':
      return { severityNumber: SeverityNumber.ERROR, severityText: 'error' };
    case 'warn':
      return { severityNumber: SeverityNumber.WARN, severityText: 'warn' };
    case 'debug':
      return { severityNumber: SeverityNumber.DEBUG, severityText: 'debug' };
    default:
      return { severityNumber: SeverityNumber.INFO, severityText: 'info' };
  }
}

function emitPosthogLogSync(
  level: 'info' | 'warn' | 'error' | 'debug',
  payload: Record<string, unknown>,
  message?: string,
): void {
  if (!posthogLogger) return;
  const { severityNumber, severityText } = severityForLevel(level);
  posthogLogger.emit({
    severityNumber,
    severityText,
    body: message || '',
    attributes: {
      level,
      project_id: projectId,
      source: 'pino',
      ...normalizeAttributes(payload),
    },
  });
}

export async function emitPosthogLog(
  level: 'info' | 'warn' | 'error' | 'debug',
  payload: Record<string, unknown>,
  message?: string,
): Promise<void> {
  if (!isPosthogEnabled()) {
    logPosthog('debug', 'Log not sent — PostHog disabled', { level, message });
    return;
  }

  try {
    await ensureInitialized();
    if (!posthogLogger) {
      logPosthog('warn', 'Log not sent — PostHog OTLP logger unavailable', { level, message });
      return;
    }

    const augmentedMessage = augmentPosthogMessage(message, payload);
    emitPosthogLogSync(level, payload, augmentedMessage);
    logPosthog('debug', 'Log sent to PostHog', { level, message: augmentedMessage });
  } catch (err) {
    logPosthog('error', 'Log not sent — PostHog OTLP emit failed', {
      level,
      message,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

export async function shutdownPosthogLogs(): Promise<void> {
  try {
    if (sdk) {
      await sdk.shutdown();
      sdk = null;
      posthogLogger = null;
      initDone = false;
      initPromise = null;
    }
    if (posthogClient) {
      try {
        await Promise.resolve((posthogClient as unknown as { flush?: () => unknown }).flush?.());
      } catch {
        // ignore
      }
      try {
        await Promise.resolve(
          (posthogClient as unknown as { shutdown?: () => unknown }).shutdown?.(),
        );
      } catch {
        // ignore
      }
      posthogClient = null;
    }
  } catch {
    // Best-effort shutdown only.
  }
}

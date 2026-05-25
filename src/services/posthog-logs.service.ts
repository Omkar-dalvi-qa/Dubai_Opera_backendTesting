import { logs, SeverityNumber } from '@opentelemetry/api-logs';
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { NodeSDK } from '@opentelemetry/sdk-node';
import { SimpleLogRecordProcessor } from '@opentelemetry/sdk-logs';
type PosthogConfig = {
  host: string;
  token: string;
  projectId: string;
};

let sdk: NodeSDK | null = null;
let posthogLogger: ReturnType<typeof logs.getLogger> | null = null;
let projectId = '';
let initDone = false;
let initPromise: Promise<void> | null = null;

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
  const host = (process.env['POSTHOG_HOST'] ?? 'https://us.i.posthog.com').trim();
  const token = (process.env['POSTHOG_TOKEN'] ?? '').trim();
  const projectIdSetting = (process.env['POSTHOG_PROJECT_ID'] ?? 'nuvio-backend').trim();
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
  return (await loadPosthogConfigFromDb()) ?? loadPosthogConfigFromEnv();
}

async function ensureInitialized(): Promise<void> {
  if (initDone) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const cfg = await resolvePosthogConfig();
    if (!cfg) {
      initDone = true;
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
    initDone = true;
  })();

  await initPromise;
}

/** Call after database is connected so integration settings can be loaded. */
export async function initPosthogLogs(): Promise<void> {
  await ensureInitialized();
  if (posthogLogger) {
    emitPosthogLogSync('info', { source: 'server' }, 'PostHog logs initialized');
  }
}

function normalizeAttributes(input: Record<string, unknown>): Record<string, string | number | boolean> {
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
  try {
    await ensureInitialized();
    emitPosthogLogSync(level, payload, message);
  } catch {
    // Never block app logging flow on telemetry issues.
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
  } catch {
    // Best-effort shutdown only.
  }
}

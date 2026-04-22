import { logs } from '@opentelemetry/api-logs';
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { BatchLogRecordProcessor, LoggerProvider } from '@opentelemetry/sdk-logs';

type PosthogConfig = {
  host: string;
  token: string;
  projectId: string;
};

let provider: LoggerProvider | null = null;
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

async function loadPosthogConfigFromDb(): Promise<PosthogConfig | null> {
  try {
    // Keep dynamic import to avoid circular logger <-> prisma dependencies.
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

    if (!integration || !integration.settings || typeof integration.settings !== 'object') {
      return null;
    }

    const settings = integration.settings as Record<string, unknown>;
    const host = getStringSetting(settings, 'API_HOST_URL');
    const token = getStringSetting(settings, 'API_TOKEN');
    const projectIdSetting = getStringSetting(settings, 'PROJECT_ID');

    if (!host || !token || !projectIdSetting) {
      return null;
    }

    return {
      host,
      token,
      projectId: projectIdSetting,
    };
  } catch {
    return null;
  }
}

async function ensureInitialized(): Promise<void> {
  if (initDone) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const cfg = await loadPosthogConfigFromDb();
    if (!cfg) {
      initDone = true;
      return;
    }

    projectId = cfg.projectId;
    provider = new LoggerProvider({
      resource: resourceFromAttributes({
        'service.name': 'nuvio-backend',
      }),
    });
    const processor = new BatchLogRecordProcessor(
      new OTLPLogExporter({
        url: toLogsUrl(cfg.host),
        headers: {
          Authorization: `Bearer ${cfg.token}`,
        },
      }),
    );
    const providerWithProcessor = provider as unknown as {
      addLogRecordProcessor?: (p: BatchLogRecordProcessor) => void;
      addLogProcessor?: (p: BatchLogRecordProcessor) => void;
    };
    if (providerWithProcessor.addLogRecordProcessor) {
      providerWithProcessor.addLogRecordProcessor(processor);
    } else {
      providerWithProcessor.addLogProcessor?.(processor);
    }

    logs.setGlobalLoggerProvider(provider);
    posthogLogger = logs.getLogger('nuvio-backend');
    initDone = true;
  })();

  await initPromise;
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

export async function emitPosthogLog(
  level: 'info' | 'warn' | 'error' | 'debug',
  payload: Record<string, unknown>,
  message?: string,
): Promise<void> {
  try {
    await ensureInitialized();
    if (!posthogLogger) return;
    posthogLogger.emit({
      severityText: level.toUpperCase(),
      body: message || '',
      attributes: {
        level,
        project_id: projectId,
        source: 'pino',
        ...normalizeAttributes(payload),
      },
    });
  } catch {
    // Never block app logging flow on telemetry issues.
  }
}

export async function shutdownPosthogLogs(): Promise<void> {
  try {
    if (provider) {
      await provider.shutdown();
    }
  } catch {
    // Best-effort shutdown only.
  }
}

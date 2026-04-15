import pino from 'pino';
import fs from 'fs';
import path from 'path';
import { PostHog } from 'posthog-node';
import { config } from './env';

const MONTH_NAMES = [
  'jan',
  'feb',
  'mar',
  'apr',
  'may',
  'jun',
  'jul',
  'aug',
  'sep',
  'oct',
  'nov',
  'dec',
] as const;

/**
 * Month folder under logs/, e.g. logs/apr2026/
 */
function getMonthLogDir(): string {
  const baseDir = path.join(process.cwd(), 'logs');
  const now = new Date();
  const monthName = MONTH_NAMES[now.getMonth()] ?? 'jan';
  const monthFolder = `${monthName}${now.getFullYear()}`;
  const monthDir = path.join(baseDir, monthFolder);
  if (!fs.existsSync(baseDir)) fs.mkdirSync(baseDir);
  if (!fs.existsSync(monthDir)) fs.mkdirSync(monthDir);
  return monthDir;
}

function getISODate(): string {
  return new Date().toISOString().slice(0, 10);
}

function getAppLogPath(): string {
  return path.join(getMonthLogDir(), `app-${getISODate()}.log`);
}

function getErrorLogPath(): string {
  return path.join(getMonthLogDir(), `error-${getISODate()}.log`);
}

function getAccessLogPath(): string {
  return path.join(getMonthLogDir(), `access-${getISODate()}.log`);
}

const sharedLoggerOptions: pino.LoggerOptions = {
  level: config.LOG.LEVEL,
  formatters: {
    level: label => ({ level: label }),
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  serializers: {
    req: req => ({
      method: req.method,
      url: req.url,
      headers: {
        'user-agent': req.headers['user-agent'],
        'content-type': req.headers['content-type'],
      },
      remoteAddress: req.remoteAddress,
    }),
    res: res => ({
      statusCode: res.statusCode,
      headers: {
        'content-type': res.headers['content-type'],
      },
    }),
    err: err => ({
      type: err.constructor.name,
      message: err.message,
      stack: err.stack,
    }),
  },
};

type PosthogConfig = {
  host: string;
  token: string;
  projectId: string;
};

let posthogClient: PostHog | null = null;
let posthogProjectId = '';
let posthogInitDone = false;
let posthogInitPromise: Promise<void> | null = null;

function getStringSetting(
  settings: Record<string, unknown>,
  key: string,
): string {
  const value = settings[key];
  return typeof value === 'string' ? value.trim() : '';
}

async function loadPosthogConfigFromDb(): Promise<PosthogConfig | null> {
  try {
    // Dynamic import avoids a top-level circular dependency between logger and prisma modules.
    const { prisma } = await import('./prisma');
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
    const projectId = getStringSetting(settings, 'PROJECT_ID');

    if (!host || !token || !projectId) {
      return null;
    }

    return { host, token, projectId };
  } catch {
    return null;
  }
}

async function ensurePosthogClientInitialized(): Promise<void> {
  if (posthogInitDone) return;
  if (posthogInitPromise) return posthogInitPromise;

  posthogInitPromise = (async () => {
    const dbConfig = await loadPosthogConfigFromDb();
    if (!dbConfig) {
      posthogInitDone = true;
      return;
    }

    posthogProjectId = dbConfig.projectId;
    posthogClient = new PostHog(dbConfig.token, {
      host: dbConfig.host,
      flushAt: 1,
      flushInterval: 0,
    });
    posthogInitDone = true;
  })();

  await posthogInitPromise;
}

function levelToSeverity(level: pino.Level): 'info' | 'warning' | 'error' | 'debug' {
  if (level === 'warn') return 'warning';
  if (level === 'error' || level === 'fatal') return 'error';
  if (level === 'debug' || level === 'trace') return 'debug';
  return 'info';
}

function normalizeLogPayload(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  return input as Record<string, unknown>;
}

function emitLogToPosthog(
  level: pino.Level,
  payload: Record<string, unknown>,
  message?: string,
): void {
  void ensurePosthogClientInitialized()
    .then(() => {
      if (!posthogClient) return;

      const safePayload = maskSensitiveData(payload);

      try {
        posthogClient.capture({
          distinctId: `backend-project-${posthogProjectId}`,
          event: 'backend_log',
          properties: {
            level,
            severity: levelToSeverity(level),
            message: message || '',
            project_id: posthogProjectId,
            environment: config.NODE_ENV,
            source: 'pino',
            ...safePayload,
          },
        });
      } catch {
        // Intentionally swallow PostHog errors to avoid logging side effects on API flow.
      }
    })
    .catch(() => {
      // Intentionally swallow initialization errors to avoid logging side effects on API flow.
    });
}

function withPosthogForwarding(base: pino.Logger): pino.Logger {
  const baseInfo = base.info.bind(base);
  const baseWarn = base.warn.bind(base);
  const baseError = base.error.bind(base);
  const baseDebug = base.debug.bind(base);

  const forwarding = {
    info: (arg1: unknown, arg2?: string) => {
      const payload = typeof arg1 === 'object' ? normalizeLogPayload(arg1) : {};
      const msg = typeof arg1 === 'string' ? arg1 : arg2;
      emitLogToPosthog('info', payload, msg);
      if (typeof arg1 === 'string') {
        baseInfo(arg1);
        return;
      }
      baseInfo(payload, msg);
    },
    warn: (arg1: unknown, arg2?: string) => {
      const payload = typeof arg1 === 'object' ? normalizeLogPayload(arg1) : {};
      const msg = typeof arg1 === 'string' ? arg1 : arg2;
      emitLogToPosthog('warn', payload, msg);
      if (typeof arg1 === 'string') {
        baseWarn(arg1);
        return;
      }
      baseWarn(payload, msg);
    },
    error: (arg1: unknown, arg2?: string) => {
      const payload = typeof arg1 === 'object' ? normalizeLogPayload(arg1) : {};
      const msg = typeof arg1 === 'string' ? arg1 : arg2;
      emitLogToPosthog('error', payload, msg);
      if (typeof arg1 === 'string') {
        baseError(arg1);
        return;
      }
      baseError(payload, msg);
    },
    debug: (arg1: unknown, arg2?: string) => {
      const payload = typeof arg1 === 'object' ? normalizeLogPayload(arg1) : {};
      const msg = typeof arg1 === 'string' ? arg1 : arg2;
      emitLogToPosthog('debug', payload, msg);
      if (typeof arg1 === 'string') {
        baseDebug(arg1);
        return;
      }
      baseDebug(payload, msg);
    },
  };

  return Object.assign(base, forwarding);
}

const prettyTransport = {
  target: 'pino-pretty',
  options: {
    colorize: true,
    translateTime: 'SYS:standard',
    ignore: 'pid,hostname',
    singleLine: false,
  },
} as const;

/**
 * Application logger.
 * Production: JSON lines to logs/{monYYYY}/app-{date}.log; errors also go to error-{date}.log in the same folder.
 * Development: pretty console when LOG_PRETTY is true.
 */
const loggerBase = config.IS_PRODUCTION
  ? pino(
      sharedLoggerOptions,
      pino.multistream([
        { level: 'info', stream: pino.destination({ dest: getAppLogPath(), append: true, sync: false }) },
        { level: 'error', stream: pino.destination({ dest: getErrorLogPath(), append: true, sync: false }) },
      ]),
    )
  : pino({
      ...sharedLoggerOptions,
      transport:
        config.LOG.PRETTY && config.IS_DEVELOPMENT
          ? prettyTransport
          : undefined,
    });

const logger = withPosthogForwarding(loggerBase);

/**
 * HTTP access only — logs/{monYYYY}/access-{date}.log in production; pretty console in development.
 */
const accessLoggerBase = config.IS_PRODUCTION
  ? pino(
      {
        level: 'info',
        formatters: { level: label => ({ level: label }) },
        timestamp: pino.stdTimeFunctions.isoTime,
      },
      pino.destination({ dest: getAccessLogPath(), append: true, sync: false }),
    )
  : config.IS_DEVELOPMENT && config.LOG.PRETTY
    ? pino({
        level: 'info',
        formatters: { level: label => ({ level: label }) },
        timestamp: pino.stdTimeFunctions.isoTime,
        transport: {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'SYS:standard',
            ignore: 'pid,hostname',
            singleLine: true,
            messageFormat: '[access] {method} {path} {statusCode} {durationMs}ms — {msg}',
          },
        },
      })
    : pino({ level: 'silent' });

const accessLogger = withPosthogForwarding(accessLoggerBase);

/**
 * Security-aware logger that masks sensitive data
 */
export const secureLogger = {
  info: (obj: Record<string, unknown>, msg?: string) => {
    logger.info(maskSensitiveData(obj), msg);
  },
  warn: (obj: Record<string, unknown>, msg?: string) => {
    logger.warn(maskSensitiveData(obj), msg);
  },
  error: (obj: Record<string, unknown>, msg?: string) => {
    logger.error(maskSensitiveData(obj), msg);
  },
  debug: (obj: Record<string, unknown>, msg?: string) => {
    logger.debug(maskSensitiveData(obj), msg);
  },
};

function maskSensitiveData(obj: Record<string, unknown>): Record<string, unknown> {
  const sensitiveKeys = [
    'password',
    'token',
    'secret',
    'key',
    'authorization',
    'cookie',
    'session',
  ];

  const masked = { ...obj };

  for (const key of Object.keys(masked)) {
    if (sensitiveKeys.some(sensitive => key.toLowerCase().includes(sensitive))) {
      masked[key] = '[MASKED]';
    }
  }

  return masked;
}

export { logger, accessLogger };

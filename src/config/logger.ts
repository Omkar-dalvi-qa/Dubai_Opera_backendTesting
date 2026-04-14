import pino from 'pino';
import fs from 'fs';
import path from 'path';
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
const logger = config.IS_PRODUCTION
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

/**
 * HTTP access only — logs/{monYYYY}/access-{date}.log in production; pretty console in development.
 */
const accessLogger = config.IS_PRODUCTION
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

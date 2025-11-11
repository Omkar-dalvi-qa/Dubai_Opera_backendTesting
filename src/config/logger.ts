import pino from 'pino';
import fs from 'fs';
import path from 'path';
import { config } from './env';

/**
 * Generate dynamic log directory and file path
 * e.g. logs/jan2025/2025-11-10.log
 */
function getLogFilePath(): string {
  const baseDir = path.join(process.cwd(), 'logs');

  // Create month folder (e.g., jan2025)
  const now = new Date();
  const monthNames = [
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
  ];
  const monthFolder = `${monthNames[now.getMonth()]}${now.getFullYear()}`;
  const monthDir = path.join(baseDir, monthFolder);

  // Ensure directories exist
  if (!fs.existsSync(baseDir)) fs.mkdirSync(baseDir);
  if (!fs.existsSync(monthDir)) fs.mkdirSync(monthDir);

  // Daily log file (e.g., 2025-11-10.log)
  const date = now.toISOString().split('T')[0];
  return path.join(monthDir, `${date}.log`);
}

/**
 * Create logger with dynamic daily log rotation inside month folder
 */
const logger = pino({
  level: config.LOG.LEVEL,
  transport:
    config.LOG.PRETTY && config.IS_DEVELOPMENT
      ? {
          target: 'pino-pretty',
          options: {
            // destination: getLogFilePath(),
            // mkdir: true,
            // append: true,
            colorize: true,
            translateTime: 'SYS:standard',
            ignore: 'pid,hostname',
            singleLine: false,
          },
        }
      : config.IS_PRODUCTION
        ? {
            target: 'pino/file',
            options: {
              destination: getLogFilePath(),
              mkdir: true,
              append: true,
            },
          }
        : undefined,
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
} as pino.LoggerOptions);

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

export { logger };

import pino from 'pino';
import { config } from './env';

/**
 * Enterprise-grade logger configuration with daily rotation
 * Provides structured logging with different transports for each environment
 * Includes performance monitoring and security considerations
 */
const logger = pino({
  level: config.LOG.LEVEL,
  transport:
    config.LOG.PRETTY && config.IS_DEVELOPMENT
      ? {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'SYS:standard',
            ignore: 'pid,hostname',
            singleLine: false,
          },
        }
      : config.IS_PRODUCTION
        ? {
            target: 'pino-roll',
            options: {
              file: 'logs/app.log',
              frequency: 'daily',
              size: '10m',
              mkdir: true,
            },
          }
        : undefined,
  formatters: {
    level: label => {
      return { level: label };
    },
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
 * Prevents logging of passwords, tokens, and other sensitive information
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

/**
 * Masks sensitive data in log objects
 * @param obj - Object to mask
 * @returns Object with sensitive data masked
 */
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

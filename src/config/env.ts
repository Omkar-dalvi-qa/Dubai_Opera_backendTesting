import Joi from 'joi';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

interface EnvVars {
  NODE_ENV: 'development' | 'production' | 'test';
  PORT: number;
  DATABASE_URL: string;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  JWT_REFRESH_EXPIRES_IN: string;
  CORS_ORIGINS: string;
  RATE_LIMIT_MAX_REQUESTS: number;
  RATE_LIMIT_WINDOW_MS: number;
  LOG_LEVEL: 'error' | 'warn' | 'info' | 'debug';
  LOG_PRETTY: boolean;
  BCRYPT_ROUNDS: number;
  CACHE_TTL: number;
  REDIS_URL: string;
  REDIS_PASSWORD: string;
  REDIS_DB: number;
  SMTP_HOST: string;
  SMTP_PORT: number;
  SMTP_SECURE: boolean;
  SMTP_USER: string;
  SMTP_PASS: string;
  SMTP_FROM_EMAIL: string;
  SMTP_FROM_NAME: string;
  FRONTEND_URL: string;
  WEBSITE_URL: string;
  WEBSITE_CMS_URL: string;
}

const envSchema = Joi.object<EnvVars>({
  NODE_ENV: Joi.string().valid('development', 'production', 'test').default('development'),
  PORT: Joi.number().integer().min(1000).max(65535).default(3000),
  DATABASE_URL: Joi.string().min(1).required(),
  JWT_SECRET: Joi.string().min(32).required(),
  JWT_EXPIRES_IN: Joi.string().default('7d'),
  JWT_REFRESH_EXPIRES_IN: Joi.string().default('30d'),
  CORS_ORIGINS: Joi.string().min(1).default('http://localhost:3000'),
  RATE_LIMIT_MAX_REQUESTS: Joi.number().integer().min(1).max(10000).default(100),
  RATE_LIMIT_WINDOW_MS: Joi.number().integer().min(60000).default(60000),
  LOG_LEVEL: Joi.string().valid('error', 'warn', 'info', 'debug').default('info'),
  LOG_PRETTY: Joi.boolean().truthy('true').falsy('false').default(true),
  BCRYPT_ROUNDS: Joi.number().integer().min(10).max(15).default(12),
  CACHE_TTL: Joi.number().integer().min(0).default(0),
  REDIS_URL: Joi.string().allow('').default(''),
  REDIS_PASSWORD: Joi.string().allow('').default(''),
  REDIS_DB: Joi.number().integer().min(0).default(0),
  SMTP_HOST: Joi.string().min(1).optional(),
  SMTP_PORT: Joi.number().integer().min(1).max(65535).default(587),
  SMTP_SECURE: Joi.boolean().truthy('true').falsy('false').default(false),
  SMTP_USER: Joi.string().min(1).optional(),
  SMTP_PASS: Joi.string().min(1).optional(),
  SMTP_FROM_EMAIL: Joi.string().email().optional(),
  SMTP_FROM_NAME: Joi.string().min(1).default('Nuvio Events'),
  FRONTEND_URL: Joi.string().uri().optional(),
  WEBSITE_URL: Joi.string().uri().optional(),
})
  .prefs({ abortEarly: false, convert: true })
  .unknown(true);

const { value, error } = envSchema.validate(process.env);

if (error) {
  throw new Error(
    `Environment validation failed: ${error.details.map(detail => detail.message).join(', ')}`,
  );
}

const env = value as EnvVars;

export const config = {
  // Application
  NODE_ENV: env.NODE_ENV,
  PORT: env.PORT,
  IS_DEVELOPMENT: env.NODE_ENV === 'development',
  IS_PRODUCTION: env.NODE_ENV === 'production',
  IS_TEST: env.NODE_ENV === 'test',

  // Database
  DATABASE_URL: env.DATABASE_URL,

  // JWT
  JWT: {
    SECRET: env.JWT_SECRET,
    EXPIRES_IN: env.JWT_EXPIRES_IN,
    REFRESH_EXPIRES_IN: env.JWT_REFRESH_EXPIRES_IN,
  },

  // CORS
  CORS_ORIGINS: env.CORS_ORIGINS.split(',').map(origin => origin.trim()),

  // Rate Limiting
  RATE_LIMIT: {
    MAX_REQUESTS: env.RATE_LIMIT_MAX_REQUESTS,
    WINDOW_MS: env.RATE_LIMIT_WINDOW_MS,
  },

  // Logging
  LOG: {
    LEVEL: env.LOG_LEVEL,
    PRETTY: env.LOG_PRETTY,
  },

  // Security
  BCRYPT_ROUNDS: env.BCRYPT_ROUNDS,

  // Cache
  CACHE_TTL: env.CACHE_TTL,
  REDIS: {
    URL: env.REDIS_URL,
    PASSWORD: env.REDIS_PASSWORD,
    DB: env.REDIS_DB,
    ENABLED: Boolean(env.REDIS_URL),
  },

  // SMTP
  SMTP: {
    HOST: env.SMTP_HOST,
    PORT: env.SMTP_PORT,
    SECURE: env.SMTP_SECURE,
    USER: env.SMTP_USER,
    PASS: env.SMTP_PASS,
    FROM_EMAIL: env.SMTP_FROM_EMAIL,
    FROM_NAME: env.SMTP_FROM_NAME,
  },

  // Frontend
  FRONTEND_URL: env.FRONTEND_URL,
  WEBSITE_URL: env.WEBSITE_URL,
  WEBSITE_CMS_URL: env.WEBSITE_CMS_URL,
} as const;

export type Config = typeof config;

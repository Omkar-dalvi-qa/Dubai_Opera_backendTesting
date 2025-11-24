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
} as const;

export type Config = typeof config;

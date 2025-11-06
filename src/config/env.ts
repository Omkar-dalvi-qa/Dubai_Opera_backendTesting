import { z } from 'zod';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

/**
 * Environment validation schema with strict validation
 * Ensures all required environment variables are present and valid
 */
const envSchema = z.object({
  // Application
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().min(1000).max(65535).default(3000),
  
  // Database
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  
  // Redis
  REDIS_URL: z.string().url('Invalid Redis URL').default('redis://localhost:6379'),
  REDIS_PASSWORD: z.string().optional(),
  REDIS_DB: z.coerce.number().min(0).max(15).default(0),
  
  // RabbitMQ
  RABBITMQ_URL: z.string().url('Invalid RabbitMQ URL').default('amqp://localhost:5672'),
  RABBITMQ_QUEUE_PREFIX: z.string().min(1).default('galaxy'),
  
  // JWT
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('30d'),
  
  // CORS
  CORS_ORIGINS: z.string().transform((origins) => 
    origins.split(',').map(origin => origin.trim())
  ).default('http://localhost:3000'),
  
  // Rate Limiting
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().min(1).max(1000).default(100),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().min(60000).default(60000), // 1 minute
  
  // Logging
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
  LOG_PRETTY: z.coerce.boolean().default(true),
  
  // Security
  BCRYPT_ROUNDS: z.coerce.number().min(10).max(15).default(12),
  
  // Cache
  CACHE_TTL: z.coerce.number().min(0).default(0), // 0 = no TTL
});

/**
 * Validated environment configuration
 * Throws descriptive error if any required variables are missing or invalid
 */
const env = envSchema.parse(process.env);

export const config = {
  // Application
  NODE_ENV: env.NODE_ENV,
  PORT: env.PORT,
  IS_DEVELOPMENT: env.NODE_ENV === 'development',
  IS_PRODUCTION: env.NODE_ENV === 'production',
  IS_TEST: env.NODE_ENV === 'test',
  
  // Database
  DATABASE_URL: env.DATABASE_URL,
  
  // Redis
  REDIS: {
    URL: env.REDIS_URL,
    PASSWORD: env.REDIS_PASSWORD,
    DB: env.REDIS_DB,
  },
  
  // RabbitMQ
  RABBITMQ: {
    URL: env.RABBITMQ_URL,
    QUEUE_PREFIX: env.RABBITMQ_QUEUE_PREFIX,
  },
  
  // JWT
  JWT: {
    SECRET: env.JWT_SECRET,
    EXPIRES_IN: env.JWT_EXPIRES_IN,
    REFRESH_EXPIRES_IN: env.JWT_REFRESH_EXPIRES_IN,
  },
  
  // CORS
  CORS_ORIGINS: env.CORS_ORIGINS,
  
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

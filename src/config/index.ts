import { z } from 'zod';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Environment validation schema
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(3000),
  
  // Database
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  
  // Redis
  REDIS_URL: z.string().default('redis://localhost:6379'),
  REDIS_PASSWORD: z.string().optional(),
  REDIS_DB: z.coerce.number().default(0),
  
  // RabbitMQ
  RABBITMQ_URL: z.string().default('amqp://localhost:5672'),
  RABBITMQ_QUEUE_PREFIX: z.string().default('galaxy'),
  
  // JWT
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('30d'),
  
  // CORS
  CORS_ORIGINS: z.string().transform((origins) => 
    origins.split(',').map(origin => origin.trim())
  ).default('http://localhost:3000'),
  
  // Rate Limiting
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().default(100),
  
  // Logging
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
  LOG_PRETTY: z.coerce.boolean().default(true),
  
  // Security
  BCRYPT_ROUNDS: z.coerce.number().min(10).max(15).default(12),
});

// Validate environment variables
const env = envSchema.parse(process.env);

export const config = {
  NODE_ENV: env.NODE_ENV,
  PORT: env.PORT,
  DATABASE_URL: env.DATABASE_URL,
  REDIS_URL: env.REDIS_URL,
  REDIS_PASSWORD: env.REDIS_PASSWORD,
  REDIS_DB: env.REDIS_DB,
  RABBITMQ_URL: env.RABBITMQ_URL,
  RABBITMQ_QUEUE_PREFIX: env.RABBITMQ_QUEUE_PREFIX,
  JWT_SECRET: env.JWT_SECRET,
  JWT_EXPIRES_IN: env.JWT_EXPIRES_IN,
  JWT_REFRESH_EXPIRES_IN: env.JWT_REFRESH_EXPIRES_IN,
  CORS_ORIGINS: env.CORS_ORIGINS,
  RATE_LIMIT_MAX_REQUESTS: env.RATE_LIMIT_MAX_REQUESTS,
  LOG_LEVEL: env.LOG_LEVEL,
  LOG_PRETTY: env.LOG_PRETTY,
  BCRYPT_ROUNDS: env.BCRYPT_ROUNDS,
} as const;

export type Config = typeof config;

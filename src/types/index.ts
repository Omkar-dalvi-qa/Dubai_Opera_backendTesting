/**
 * Enterprise Type Definitions
 * Provides explicit, meaningful type definitions for all application data structures
 * Replaces all 'any' and 'unknown' types with proper TypeScript interfaces
 */

import { Request, Response, NextFunction } from 'express';

// =======================================================
// CORE APPLICATION TYPES
// =======================================================

/**
 * Standard API response structure
 */
export interface ApiResponse<T = Record<string, never>> {
  success: boolean;
  message: string;
  data?: T;
  timestamp: string;
}

/**
 * Pagination parameters
 */
export interface PaginationParams {
  page: number;
  limit: number;
  total?: number;
  totalPages?: number;
}

/**
 * Query parameters for list endpoints
 */
export interface ListQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

// =======================================================
// RABBITMQ TYPES
// =======================================================

/**
 * RabbitMQ connection interface (compatible with amqplib)
 */
export interface RabbitMQConnection {
  on(event: string, callback: (error?: Error) => void): void;
  createChannel(): Promise<RabbitMQChannel>;
  close(): Promise<void>;
}

/**
 * RabbitMQ channel interface (compatible with amqplib)
 */
export interface RabbitMQChannel {
  assertQueue(
    queue: string,
    options: { durable: boolean; arguments?: Record<string, unknown> },
  ): Promise<{ queue: string }>;
  consume(
    queue: string,
    callback: (msg: RabbitMQMessage | null) => Promise<void>,
  ): Promise<{ consumerTag: string }>;
  ack(msg: RabbitMQMessage): void;
  nack(msg: RabbitMQMessage, allUpTo?: boolean, requeue?: boolean): void;
  sendToQueue(queue: string, content: Buffer, options?: Record<string, unknown>): boolean;
  checkQueue(
    queue: string,
  ): Promise<{ queue: string; messageCount: number; consumerCount: number }>;
  close(): Promise<void>;
}

/**
 * RabbitMQ message structure
 */
export interface RabbitMQMessage {
  content: Buffer;
  properties: Record<string, unknown>;
}

/**
 * Queue message payload structure
 */
export interface QueueMessage<T = Record<string, never>> {
  id: string;
  type: string;
  payload: T;
  timestamp: string;
  retryCount?: number;
}

// =======================================================
// WORKER TYPES
// =======================================================

/**
 * Print job message structure
 */
export interface PrintJobMessage {
  jobId: string;
  printType: 'THERMAL' | 'BOCA' | 'VIRTUAL';
  printerId: string;
  content: string;
  wristbandData?: WristbandData;
  destination?: string;
}

/**
 * Wristband data structure
 */
export interface WristbandData {
  id: string;
  name: string;
  type: string;
  color: string;
  size: string;
  qrCode: string;
}

/**
 * Refund request message structure
 */
export interface RefundRequestMessage {
  refundId: string;
  transactionId: string;
  amount: number;
  reason: string;
  requestedBy: string;
  refundType?: 'FULL_REFUND' | 'PARTIAL_REFUND' | 'TICKET_REVERSAL';
  originalAmount?: number;
  ticketId?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Aggregator task message structure
 */
export interface AggregatorTaskMessage {
  taskId: string;
  type: 'sync_data' | 'process_batch' | 'update_mappings';
  source: string;
  data: AggregatorData;
  priority: number;
}

/**
 * Aggregator data structure
 */
export interface AggregatorData {
  items: AggregatorItem[];
  metadata: Record<string, unknown>;
  timestamp: string;
}

/**
 * Aggregator item structure
 */
export interface AggregatorItem {
  id: string;
  type: string;
  data: Record<string, unknown>;
  status: 'PENDING' | 'PROCESSED' | 'FAILED';
}

// =======================================================
// CACHE TYPES
// =======================================================

/**
 * Cache value structure
 */
export interface CacheValue<T = Record<string, never>> {
  data: T;
  timestamp: number;
  dependencies?: string[];
}

/**
 * Cache dependency structure
 */
export interface CacheDependency {
  parentKey: string;
  childKey: string;
  createdAt: number;
}

// =======================================================
// MIDDLEWARE TYPES
// =======================================================

/**
 * Express middleware function type
 */
export type MiddlewareFunction = (
  req: Request,
  res: Response,
  next: NextFunction,
  next: () => void,
) => void;

/**
 * Async middleware function type
 */
export type AsyncMiddlewareFunction = (
  req: Request,
  res: Response,
  next: () => void,
) => Promise<void>;

/**
 * Request validation structures
 */
export type ValidationPrimitive = string | number | boolean | null | Date;

export type ValidationValue =
  | ValidationPrimitive
  | ValidationValue[]
  | { [key: string]: ValidationValue };

export type ValidationRecord = { [key: string]: ValidationValue };

export interface ValidationSchema {
  body?: ValidationRecord;
  query?: ValidationRecord;
  params?: ValidationRecord;
}

// =======================================================
// SECURITY TYPES
// =======================================================

/**
 * Sanitized object structure
 */
export type SanitizedObject =
  | string
  | number
  | boolean
  | SanitizedObject[]
  | { [key: string]: SanitizedObject };

/**
 * Security headers configuration
 */
export interface SecurityHeaders {
  contentSecurityPolicy?: Record<string, unknown>;
  crossOriginEmbedderPolicy?: boolean;
  crossOriginOpenerPolicy?: string;
  crossOriginResourcePolicy?: string;
  dnsPrefetchControl?: boolean;
  frameguard?: { action: string };
  hidePoweredBy?: boolean;
  hsts?: Record<string, unknown>;
  ieNoOpen?: boolean;
  noSniff?: boolean;
  originAgentCluster?: boolean;
  permittedCrossDomainPolicies?: boolean;
  referrerPolicy?: string;
  xssFilter?: boolean;
}

// =======================================================
// LOGGING TYPES
// =======================================================

/**
 * Log entry structure
 */
export interface LogEntry {
  level: 'error' | 'warn' | 'info' | 'debug';
  message: string;
  timestamp: string;
  data?: Record<string, unknown>;
  error?: Error;
}

/**
 * Request log data
 */
export interface RequestLogData {
  method: string;
  url: string;
  statusCode: number;
  duration: number;
  ip: string;
  userAgent?: string;
}

// =======================================================
// DATABASE TYPES
// =======================================================

/**
 * Database query result
 */
export interface QueryResult<T = Record<string, never>> {
  data: T[];
  count: number;
  page: number;
  limit: number;
}

/**
 * Database transaction options
 */
export interface TransactionOptions {
  timeout?: number;
  isolationLevel?: string;
}

// =======================================================
// CONFIGURATION TYPES
// =======================================================

/**
 * Redis configuration options
 */
export interface RedisConfig {
  url: string;
  password?: string;
  db: number;
  maxRetriesPerRequest: number;
  lazyConnect: boolean;
  keepAlive: number;
  connectTimeout: number;
  commandTimeout: number;
}

/**
 * RabbitMQ configuration options
 */
export interface RabbitMQConfig {
  url: string;
  queuePrefix: string;
  exchangeName: string;
  retryAttempts: number;
  retryDelay: number;
}

/**
 * Logger configuration options
 */
export interface LoggerConfig {
  level: 'error' | 'warn' | 'info' | 'debug';
  pretty: boolean;
  file?: string;
  maxSize?: string;
  maxFiles?: number;
}

// =======================================================
// ERROR TYPES
// =======================================================

/**
 * Application error structure
 */
export interface AppErrorData {
  message: string;
  statusCode: number;
  isOperational: boolean;
  timestamp: string;
  stack?: string;
  details?: Record<string, unknown>;
}

/**
 * Validation error structure
 */
export interface ValidationError {
  field: string;
  message: string;
  value: unknown;
}

/**
 * Database error structure
 */
export interface DatabaseError {
  code: string;
  message: string;
  query?: string;
  parameters?: unknown[];
}

// =======================================================
// UTILITY TYPES
// =======================================================

/**
 * Generic success response
 */
export type SuccessResponse<T = Record<string, never>> = {
  success: true;
  message: string;
  data: T;
  timestamp: string;
};

/**
 * Generic error response
 */
export type ErrorResponse = {
  success: false;
  message: string;
  error?: string;
  timestamp: string;
};

/**
 * Generic API response
 */
export type ApiResponseType<T = Record<string, never>> = SuccessResponse<T> | ErrorResponse;

// =======================================================

export type MenuGroup = {
  name: string;
  description: string;
  sort_order: number;
  menus: Menu[];
};

export type Menu = {
  key: string | null;
  label: string;
  icon: string;
  sort_order: number;
  parent_id?: string;
  permissions: {
    is_allowed: boolean;
    read: boolean;
    create: boolean;
    update: boolean;
    delete: boolean;
  };
  children?: Menu[];
};

export type UserDataScope = {
  organization: number;
  business_unit: number[];
  location: number[];
  sub_location: number[];
  properties: {
    id: number;
    name: string;
    user_type: 'business_unit' | 'location' | 'sub_location';
    country_id: number;
  }[];
};

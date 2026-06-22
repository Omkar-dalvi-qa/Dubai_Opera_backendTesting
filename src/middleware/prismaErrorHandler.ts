// prismaErrorHandler.ts
import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { logger, POSTHOG_SEND } from '@/config/logger';
import { config } from '@/config/env';
import { capturePosthogException } from '@/services/posthog-logs.service';

function capturePrismaErrorForPosthog(
  err: unknown,
  req: Request,
  details: {
    code: string;
    message: string;
    type: string;
    target?: string;
    constraintName?: string;
    statusCode: number;
  },
): void {
  void capturePosthogException(err, {
    imp_log: true,
    imp_log_key: `prisma.${details.code}`,
    module: 'middleware',
    source: 'prismaErrorHandler',
    type: 'PRISMA_ERROR',
    prisma_code: details.code,
    prisma_type: details.type,
    prisma_message: details.message,
    statusCode: details.statusCode,
    ...(details.target ? { target: details.target } : {}),
    ...(details.constraintName ? { constraint: details.constraintName } : {}),
    method: req.method,
    url: req.originalUrl || req.url,
    ip: req.ip,
  });
}

/**
 * Prisma error handler middleware
 * Should be used **before the general error handler**
 */
export function prismaErrorHandler(
  err: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (err instanceof Prisma.PrismaClientInitializationError) {
    logger.error(
      {
        ...POSTHOG_SEND,
        imp_log_key: `prisma.${err.errorCode ?? 'INIT_ERROR'}`,
        module: 'middleware',
        error: {
          message: err.message,
          code: err.errorCode ?? 'INIT_ERROR',
          type: 'PRISMA_INIT_ERROR',
          timestamp: new Date().toISOString(),
        },
        request: {
          method: req.method,
          url: req.url,
          ip: req.ip,
        },
      },
      'Prisma initialization error occurred',
    );

    // Map init error codes
    let message = 'Database initialization error.';
    switch (err.errorCode) {
      case 'P1000':
        message = 'Authentication failed: invalid database credentials.';
        break;
      case 'P1001':
        message = 'Database server is unreachable.';
        break;
      case 'P1003':
        message = 'Database does not exist at the provided connection URL.';
        break;
      case 'P1013':
        message = 'Invalid database connection string.';
        break;
    }

    res.fail(message, 500, {
      type: 'PRISMA_ERROR',
      code: err.errorCode,
      target: 'database',
    });

    capturePrismaErrorForPosthog(err, req, {
      code: err.errorCode ?? 'INIT_ERROR',
      message,
      type: 'PRISMA_INIT_ERROR',
      target: 'database',
      statusCode: 500,
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    const target = Array.isArray(err.meta?.['target'])
      ? (err.meta?.['target'] as string[]).join(', ')
      : 'unknown field';

    let message = '';
    let constraintName: string | undefined = undefined;

    switch (err.code) {
      case 'P1000':
        message = 'Authentication failed: invalid database credentials.';
        break;
      case 'P1001':
        message =
          'Database server unreachable. Check your connection string or server availability.';
        break;
      case 'P1002':
        message = 'The database operation timed out.';
        break;
      case 'P1003':
        message = 'Database does not exist at the provided connection URL.';
        break;
      case 'P1008':
        message = 'Database operation was canceled.';
        break;
      case 'P1009':
        message = 'Database already exists at the provided connection URL.';
        break;
      case 'P1010':
        message = 'User does not have access rights to the database.';
        break;
      case 'P1011':
        message = 'Error opening a TLS connection to the database.';
        break;
      case 'P1012':
        message = 'Schema parsing error. Check your Prisma schema file.';
        break;
      case 'P1013':
        message = 'Invalid database connection string.';
        break;
      case 'P1014':
        message = 'The underlying database file was not found.';
        break;
      case 'P1015':
        message = 'Database version not supported.';
        break;
      case 'P2000':
        message = `Value too long for column ${target}.`;
        break;
      case 'P2001':
        message = `Record not found for ${target}.`;
        break;
      case 'P2002':
        message = `Duplicate value for ${target}.`;
        break;
      case 'P2003': {
        // P2003 puts the column in meta.field_name (not meta.target); surface it
        // so the failing relation is identifiable instead of "unknown field".
        const fieldName =
          typeof err.meta?.['field_name'] === 'string'
            ? (err.meta['field_name'] as string)
            : typeof err.meta?.['constraint'] === 'string'
              ? (err.meta['constraint'] as string)
              : target;
        message = `Foreign key constraint failed on ${fieldName}.`;
        break;
      }
      case 'P2004': {
        // Extract constraint name from error message
        const errorMessage = err.message || '';

        // Try to extract constraint name from common error message patterns
        const constraintMatch =
          errorMessage.match(/constraint "([^"]+)"/i) ||
          errorMessage.match(/constraint ([a-z_]+)/i);
        if (constraintMatch) {
          constraintName = constraintMatch[1];
        }

        // Map known capacity constraints to user-friendly messages
        const constraintMessages: Record<string, string> = {
          check_remaining_capacity_non_negative:
            'Capacity constraint failed: Remaining capacity cannot be negative. This usually means you are trying to book more tickets than available.',
          check_reserved_capacity_non_negative:
            'Capacity constraint failed: Reserved capacity cannot be negative.',
          check_sold_capacity_non_negative:
            'Capacity constraint failed: Sold capacity cannot be negative.',
        };

        if (constraintName) {
          const mappedMessage = constraintMessages[constraintName];
          if (mappedMessage) {
            message = mappedMessage;
          } else {
            message = `Database constraint failed: ${constraintName.replace(/_/g, ' ')}.`;
          }
        } else {
          message = 'Constraint failed on the database.';
        }
        break;
      }
      case 'P2005':
        message = `Invalid value stored in ${target}.`;
        break;
      case 'P2006':
        message = `Invalid value provided for field ${target}.`;
        break;
      case 'P2007':
        message = 'Data validation error.';
        break;
      case 'P2008':
        message = 'Failed to parse database query.';
        break;
      case 'P2009':
        message = 'Failed to validate the query.';
        break;
      case 'P2010':
        message = 'Raw query failed.';
        break;
      case 'P2011':
        message = `Null constraint violation on field ${target}.`;
        break;
      case 'P2012':
        message = `Missing required value for field ${target}.`;
        break;
      case 'P2013':
        message = 'Missing required argument for database query.';
        break;
      case 'P2014':
        message = 'Relation violation: trying to disconnect or connect records incorrectly.';
        break;
      case 'P2015':
        message = 'Related record not found.';
        break;
      case 'P2016':
        message = 'Query interpretation error.';
        break;
      case 'P2017':
        message = 'Relation records not connected.';
        break;
      case 'P2018':
        message = 'Required connected records not found.';
        break;
      case 'P2019':
        message = 'Input error: invalid data provided.';
        break;
      case 'P2020':
        message = 'Value out of range for the field type.';
        break;
      case 'P2021':
        message = 'Table not found in the database.';
        break;
      case 'P2022':
        message = 'Column not found in the database.';
        break;
      case 'P2023':
        message = 'Inconsistent data in the database.';
        break;
      case 'P2024':
        message = 'Timed out while fetching a connection from the connection pool.';
        break;
      case 'P2025':
        message = 'Record not found or already deleted.';
        break;
      case 'P2026':
        message = 'Unsupported feature or operation in the current database engine.';
        break;
      case 'P2027':
        message = 'Multiple errors occurred during query execution.';
        break;
      case 'P2028':
        message = 'Transaction API error.';
        break;
      case 'P2029':
        message = 'Query execution exceeded resource limits.';
        break;
      case 'P2030':
        message = 'Cannot find a fulltext index for the search field.';
        break;
      case 'P2031':
        message = 'Database engine received invalid data.';
        break;
      case 'P2033':
        message = 'Number too large to fit in the database field.';
        break;
      case 'P2034':
        message = 'Transaction conflict occurred. Try again.';
        break;
      case 'P2036':
        message = 'Too many database connections open.';
        break;
      case 'P2037':
        message = 'Server closed the connection unexpectedly.';
        break;
      case 'P2038':
        message = 'Unknown Prisma engine error occurred.';
        break;
      default:
        message = `Unhandled Prisma error [${err.code}].`;
    }

    logger.error(
      {
        ...POSTHOG_SEND,
        imp_log_key: `prisma.${err.code}`,
        module: 'middleware',
        error: {
          message,
          code: err.code,
          target,
          type: 'PRISMA_ERROR',
          timestamp: new Date().toISOString(),
        },
        request: {
          method: req.method,
          url: req.url,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          body: config.IS_DEVELOPMENT ? req.body : undefined,
        },
      },
      'Prisma error occurred',
    );

    // Use appropriate status codes: 400 for constraint violations (P2004), 409 for conflicts (P2002), etc.
    const statusCode =
      err.code === 'P2004'
        ? 400 // Constraint violation
        : err.code === 'P2002'
          ? 409 // Duplicate/Conflict
          : err.code === 'P2003'
            ? 400 // Foreign key constraint
            : err.code === 'P2011'
              ? 400 // Null constraint
              : 400; // Default to 400 for other Prisma errors

    capturePrismaErrorForPosthog(err, req, {
      code: err.code,
      message,
      type: 'PRISMA_ERROR',
      target,
      ...(constraintName ? { constraintName } : {}),
      statusCode,
    });

    res.fail(message, statusCode, {
      type: 'PRISMA_ERROR',
      code: err.code,
      target,
      ...(constraintName && { constraint: constraintName }),
    });
    return;
  }

  next(err);
}

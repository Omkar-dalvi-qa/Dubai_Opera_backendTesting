import { Request, Response, NextFunction } from 'express';
import { Schema, ValidationErrorItem, ValidationOptions } from 'joi';
import type { ValidationRecord } from '../types';
import { AppError } from './errorHandler';

const defaultValidationOptions: ValidationOptions = {
  abortEarly: false,
  convert: true,
  stripUnknown: true,
};

interface RequestSchema<
  TBody extends ValidationRecord = ValidationRecord,
  TQuery extends ValidationRecord = ValidationRecord,
  TParams extends ValidationRecord = ValidationRecord,
> {
  body?: Schema<TBody>;
  query?: Schema<TQuery>;
  params?: Schema<TParams>;
}

function formatErrorMessages(details: readonly ValidationErrorItem[]): string {
  const formatted = details.map(detail => {
    const path = detail.path.join('.') || 'root';
    return `${path}: ${detail.message.replace(/"/g, "'")}`;
  });

  return formatted.join(', ');
}

/**
 * Request validation middleware using Joi schemas
 * Validates request body, query parameters, and route parameters
 * @param schema - Joi schema for validation
 * @returns Express middleware function
 */
export function validateRequest<
  TBody extends ValidationRecord = ValidationRecord,
  TQuery extends ValidationRecord = ValidationRecord,
  TParams extends ValidationRecord = ValidationRecord,
>(schema: RequestSchema<TBody, TQuery, TParams>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      if (schema.body) {
        const { value, error } = schema.body.validate(req.body, defaultValidationOptions);
        if (error) {
          throw new AppError(`Validation failed: ${formatErrorMessages(error.details)}`, 400);
        }
        req.body = value;
      }

      if (schema.query) {
        const { value, error } = schema.query.validate(req.query, defaultValidationOptions);
        if (error) {
          throw new AppError(`Validation failed: ${formatErrorMessages(error.details)}`, 400);
        }
        req.query = value as typeof req.query;
      }

      if (schema.params) {
        const { value, error } = schema.params.validate(req.params, defaultValidationOptions);
        if (error) {
          throw new AppError(`Validation failed: ${formatErrorMessages(error.details)}`, 400);
        }
        req.params = value as typeof req.params;
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Validates request body only
 * @param schema - Joi schema for body validation
 * @returns Express middleware function
 */
export function validateBody<TBody extends ValidationRecord = ValidationRecord>(
  schema: Schema<TBody>,
) {
  return validateRequest({ body: schema });
}

/**
 * Validates query parameters only
 * @param schema - Joi schema for query validation
 * @returns Express middleware function
 */
export function validateQuery<TQuery extends ValidationRecord = ValidationRecord>(
  schema: Schema<TQuery>,
) {
  return validateRequest({ query: schema });
}

/**
 * Validates route parameters only
 * @param schema - Joi schema for params validation
 * @returns Express middleware function
 */
export function validateParams<TParams extends ValidationRecord = ValidationRecord>(
  schema: Schema<TParams>,
) {
  return validateRequest({ params: schema });
}

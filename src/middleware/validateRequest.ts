import { Request, Response, NextFunction } from 'express';
import { z, ZodSchema } from 'zod';
import { AppError } from './errorHandler';

/**
 * Request validation middleware using Zod schemas
 * Validates request body, query parameters, and route parameters
 * @param schema - Zod schema for validation
 * @returns Express middleware function
 */
export function validateRequest(schema: {
  body?: ZodSchema;
  query?: ZodSchema;
  params?: ZodSchema;
}) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      // Validate body
      if (schema.body) {
        req.body = schema.body.parse(req.body);
      }

      // Validate query
      if (schema.query) {
        req.query = schema.query.parse(req.query);
      }

      // Validate params
      if (schema.params) {
        req.params = schema.params.parse(req.params);
      }

      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errorMessages = error.errors.map(err => ({
          field: err.path.join('.'),
          message: err.message,
          code: err.code,
        }));

        throw new AppError(
          `Validation failed: ${errorMessages.map(e => `${e.field}: ${e.message}`).join(', ')}`,
          400
        );
      }
      throw error;
    }
  };
}

/**
 * Validates request body only
 * @param schema - Zod schema for body validation
 * @returns Express middleware function
 */
export function validateBody(schema: ZodSchema) {
  return validateRequest({ body: schema });
}

/**
 * Validates query parameters only
 * @param schema - Zod schema for query validation
 * @returns Express middleware function
 */
export function validateQuery(schema: ZodSchema) {
  return validateRequest({ query: schema });
}

/**
 * Validates route parameters only
 * @param schema - Zod schema for params validation
 * @returns Express middleware function
 */
export function validateParams(schema: ZodSchema) {
  return validateRequest({ params: schema });
}

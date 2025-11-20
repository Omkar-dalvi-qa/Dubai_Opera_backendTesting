import { Request, Response, NextFunction, RequestHandler } from 'express';

/**
 * Standardized API Response shape
 */
export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    pages?: number;
    [key: string]: unknown;
  };
  timestamp: string;
}

/**
 * Helper for consistent response structure
 */
function buildResponse<T>(
  success: boolean,
  message: string,
  data?: T,
  meta?: ApiResponse['meta'],
): ApiResponse<T> {
  return {
    success,
    message,
    ...(data !== undefined ? { data } : {}),
    ...(meta ? { meta } : {}),
    timestamp: new Date().toISOString(),
  };
}

/**
 * Middleware implementation — correctly typed
 */
export const responseMiddleware: RequestHandler = (
  _req: Request,
  res: Response,
  next: NextFunction,
): void => {
  res.success = function <T>(data: T, message = 'Success', statusCode = 200) {
    return this.status(statusCode).json(buildResponse(true, message, data));
  };

  res.paginated = function <T>(
    data: T[],
    page: number,
    limit: number,
    total: number,
    message = 'Success',
  ) {
    const pages = Math.ceil(total / limit);
    return this.status(200).json(
      buildResponse(true, message, data, {
        page,
        limit,
        total,
        pages,
      }),
    );
  };

  res.fail = function (message: string, statusCode = 400, data?: Record<string, unknown>) {
    return this.status(statusCode).json(buildResponse(false, message, data));
  };

  res.created = function <T>(data: T, message = 'Resource created successfully') {
    return this.status(201).json(buildResponse(true, message, data));
  };

  res.noContent = function (message = 'No content') {
    return this.status(204).json(buildResponse(true, message));
  };

  res.unauthorized = function (message = 'Unauthorized') {
    return this.status(401).json(buildResponse(false, message));
  };

  next();
};

/**
 * Extend Express Response globally for helper typing
 */
declare global {
  namespace Express {
    interface Response {
      success<T>(data: T, message?: string, statusCode?: number): this;
      paginated<T>(data: any, page: number, limit: number, total: number, message?: string): this;
      fail(message: string, statusCode?: number, data?: Record<string, unknown>): this;
      created<T>(data: T, message?: string): this;
      noContent(message?: string): this;
      unauthorized(message?: string): this;
    }
  }
}

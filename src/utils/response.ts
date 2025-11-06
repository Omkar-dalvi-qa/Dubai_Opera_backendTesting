import { Response } from 'express';
// Response types are defined locally in this file

/**
 * Standardized API response interface
 * Ensures consistent response format across all endpoints
 */
export interface ApiResponse<T = Record<string, never>> {
  success: boolean;
  message: string;
  data?: T;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    pages?: number;
  };
  timestamp: string;
}

/**
 * Success response helper
 * @param res - Express response object
 * @param data - Response data
 * @param message - Success message
 * @param statusCode - HTTP status code
 * @returns Express response
 */
export function successResponse<T>(
  res: Response,
  data: T,
  message: string = 'Success',
  statusCode: number = 200
): Response<ApiResponse<T>> {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    timestamp: new Date().toISOString(),
  });
}

/**
 * Error response helper
 * @param res - Express response object
 * @param message - Error message
 * @param statusCode - HTTP status code
 * @param data - Additional error data
 * @returns Express response
 */
export function errorResponse(
  res: Response,
  message: string,
  statusCode: number = 400,
  data?: Record<string, never>
): Response<ApiResponse> {
  return res.status(statusCode).json({
    success: false,
    message,
    data,
    timestamp: new Date().toISOString(),
  });
}

/**
 * Paginated response helper
 * @param res - Express response object
 * @param data - Response data array
 * @param page - Current page number
 * @param limit - Items per page
 * @param total - Total number of items
 * @param message - Success message
 * @returns Express response
 */
export function paginatedResponse<T>(
  res: Response,
  data: T[],
  page: number,
  limit: number,
  total: number,
  message: string = 'Success'
): Response<ApiResponse<T[]>> {
  const pages = Math.ceil(total / limit);
  
  return res.status(200).json({
    success: true,
    message,
    data,
    meta: {
      page,
      limit,
      total,
      pages,
    },
    timestamp: new Date().toISOString(),
  });
}

/**
 * Created response helper (201 status)
 * @param res - Express response object
 * @param data - Created resource data
 * @param message - Success message
 * @returns Express response
 */
export function createdResponse<T>(
  res: Response,
  data: T,
  message: string = 'Resource created successfully'
): Response<ApiResponse<T>> {
  return successResponse(res, data, message, 201);
}

/**
 * No content response helper (204 status)
 * @param res - Express response object
 * @param message - Success message
 * @returns Express response
 */
export function noContentResponse(
  res: Response,
  message: string = 'No content'
): Response {
  return res.status(204).json({
    success: true,
    message,
    timestamp: new Date().toISOString(),
  });
}

import Joi from "joi";
import { SALES_PERFORMANCE_REPORT_OPTIONS } from './sales-performance-report.config';

const reportTypeValues = SALES_PERFORMANCE_REPORT_OPTIONS.map((option) => option.id);

export const getSalesPerformanceReportQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1).messages({
    'number.base': 'Page must be a number',
    'number.integer': 'Page must be an integer',
    'number.min': 'Page must be at least 1',
  }),
  limit: Joi.number().integer().min(1).max(100).default(10).messages({
    'number.base': 'Limit must be a number',
    'number.integer': 'Limit must be an integer',
    'number.min': 'Limit must be at least 1',
    'number.max': 'Limit must not exceed 100',
  }),
  search: Joi.string().allow('').default('').messages({
    'string.base': 'Search must be a string',
  }),
  is_all: Joi.string().default(false).messages({
    'string.base': 'Show active only must be a string',
  }),
  report_type: Joi.string().valid(...reportTypeValues).default('dsr').messages({
    'any.only': `Report type must be one of: ${reportTypeValues.join(', ')}`,
  }),
  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});
import Joi from 'joi';

export const loginOrganiserBodySchema = Joi.object({
  username: Joi.string().min(3).max(255).allow('').required().messages({
    'any.required': 'Username is required',
    'string.base': 'Username must be a string',
    'string.min': 'Username must be at least 3 characters long',
    'string.max': 'Username must not exceed 255 characters',
  }),
  password: Joi.string().min(8).max(128).required().messages({
    'any.required': 'Password is required',
    'string.base': 'Password must be a string',
    'string.max': 'Password must not exceed 128 characters',
  }),
}).options({ abortEarly: false });

export const getOrganiserProductsQuerySchema = Joi.object({
  limit: Joi.number().integer().min(1).max(100).optional().messages({
    'number.base': 'Limit must be a number',
    'number.integer': 'Limit must be an integer',
    'number.min': 'Limit must be at least 1',
    'number.max': 'Limit must be less than or equal to 100',
  }),
  page: Joi.number().integer().min(1).optional().messages({
    'number.base': 'Page must be a number',
    'number.integer': 'Page must be an integer',
    'number.min': 'Page must be at least 1',
  }),
  sort: Joi.string().valid('asc', 'desc').optional().messages({
    'string.base': 'Sort must be a string',
    'any.only': 'Sort must be either asc or desc',
  }),
  search: Joi.string()
    .trim()
    .max(255)
    .optional()
    .allow('')
    .messages({
      'string.max': 'search must be at most 255 characters',
    }),
}).options({ abortEarly: false });

/** Params for GET /organisers/analytics/:product_id (event product id) */
export const organiserAnalyticsProductIdParamsSchema = Joi.object({
  product_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Product ID is required',
    'number.base': 'Product ID must be a number',
    'number.integer': 'Product ID must be an integer',
    'number.positive': 'Product ID must be a positive number',
  }),
}).options({ abortEarly: false });

/** Query for GET /organisers/analytics/:product_id — same as external organiser analytics by event */
export const getOrganiserAnalyticsByProductIdQuerySchema = Joi.object({
  date_from: Joi.string()
    .trim()
    .empty('')
    .optional()
    .pattern(/^\d{2}-\d{2}-\d{4}$/)
    .messages({
      'string.pattern.base': 'Date from must be in DD-MM-YYYY format when provided',
    }),
  date_to: Joi.string()
    .trim()
    .empty('')
    .optional()
    .pattern(/^\d{2}-\d{2}-\d{4}$/)
    .messages({
      'string.pattern.base': 'Date to must be in DD-MM-YYYY format when provided',
    }),
  limit: Joi.number().integer().min(1).max(100).optional().messages({
    'number.base': 'Limit must be a number',
    'number.integer': 'Limit must be an integer',
    'number.min': 'Limit must be at least 1',
    'number.max': 'Limit must be less than or equal to 100',
  }),
  page: Joi.number().integer().min(1).optional().messages({
    'number.base': 'Page must be a number',
    'number.integer': 'Page must be an integer',
    'number.min': 'Page must be at least 1',
  }),
  sort: Joi.string().valid('asc', 'desc').optional().messages({
    'string.base': 'Sort must be a string',
    'any.only': 'Sort must be either asc or desc',
  }),
  search: Joi.string()
    .trim()
    .max(255)
    .optional()
    .allow('')
    .messages({
      'string.max': 'search must be at most 255 characters',
    }),
  schedule_id: Joi.number().integer().optional().messages({
    'number.base': 'Schedule ID must be a number',
    'number.integer': 'Schedule ID must be an integer',
  }),
}).options({ abortEarly: false });

/** Query for GET /organisers/revenue — date range is required */
export const getOrganiserRevenueQuerySchema = Joi.object({
  date_from: Joi.string()
    .trim()
    .required()
    .pattern(/^\d{2}-\d{2}-\d{4}$/)
    .messages({
      'any.required': 'date_from is required',
      'string.pattern.base': 'date_from must be in DD-MM-YYYY format',
    }),
  date_to: Joi.string()
    .trim()
    .required()
    .pattern(/^\d{2}-\d{2}-\d{4}$/)
    .messages({
      'any.required': 'date_to is required',
      'string.pattern.base': 'date_to must be in DD-MM-YYYY format',
    }),
}).options({ abortEarly: false });

/** Query for GET /organisers/channels */
export const getOrganiserChannelsQuerySchema = Joi.object({
  product_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'product_id must be a number',
    'number.integer': 'product_id must be an integer',
    'number.positive': 'product_id must be a positive number',
  }),
  date_from: Joi.string()
    .trim()
    .required()
    .pattern(/^\d{2}-\d{2}-\d{4}$/)
    .messages({
      'any.required': 'date_from is required',
      'string.pattern.base': 'date_from must be in DD-MM-YYYY format',
    }),
  date_to: Joi.string()
    .trim()
    .required()
    .pattern(/^\d{2}-\d{2}-\d{4}$/)
    .messages({
      'any.required': 'date_to is required',
      'string.pattern.base': 'date_to must be in DD-MM-YYYY format',
    }),
}).options({ abortEarly: false });

/** Query for GET /organisers/occupancy */
export const getOrganiserOccupancyQuerySchema = Joi.object({
  product_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'product_id must be a number',
    'number.integer': 'product_id must be an integer',
    'number.positive': 'product_id must be a positive number',
  }),
  schedule_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'schedule_id must be a number',
    'number.integer': 'schedule_id must be an integer',
    'number.positive': 'schedule_id must be a positive number',
  }),
  date_from: Joi.string()
    .trim()
    .required()
    .pattern(/^\d{2}-\d{2}-\d{4}$/)
    .messages({
      'any.required': 'date_from is required',
      'string.pattern.base': 'date_from must be in DD-MM-YYYY format',
    }),
  date_to: Joi.string()
    .trim()
    .required()
    .pattern(/^\d{2}-\d{2}-\d{4}$/)
    .messages({
      'any.required': 'date_to is required',
      'string.pattern.base': 'date_to must be in DD-MM-YYYY format',
    }),
}).options({ abortEarly: false });

/** Query for GET /organisers/sales */
export const getOrganiserSalesQuerySchema = Joi.object({
  type: Joi.string().valid('ticket', 'zone').required().messages({
    'any.required': 'type is required',
    'any.only': 'type must be either ticket or zone',
  }),
  product_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'product_id must be a number',
    'number.integer': 'product_id must be an integer',
    'number.positive': 'product_id must be a positive number',
  }),
  date_from: Joi.string()
    .trim()
    .required()
    .pattern(/^\d{2}-\d{2}-\d{4}$/)
    .messages({
      'any.required': 'date_from is required',
      'string.pattern.base': 'date_from must be in DD-MM-YYYY format',
    }),
  date_to: Joi.string()
    .trim()
    .required()
    .pattern(/^\d{2}-\d{2}-\d{4}$/)
    .messages({
      'any.required': 'date_to is required',
      'string.pattern.base': 'date_to must be in DD-MM-YYYY format',
    }),
}).options({ abortEarly: false });

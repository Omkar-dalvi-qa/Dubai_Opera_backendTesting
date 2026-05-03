import Joi from 'joi';

export const getOccupancyReportQuerySchema = Joi.object({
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

  is_all: Joi.string().valid('true', 'false').default('false'),

  sort: Joi.string()
    .valid(
      'date:asc',
      'date:desc',
      'event_name:asc',
      'event_name:desc',
      'event_type:asc',
      'event_type:desc',
      'time:asc',
      'time:desc',
      'seat_type:asc',
      'seat_type:desc',
      'admits:asc',
      'admits:desc',
      'entered:asc',
      'entered:desc',
      'auto_entered:asc',
      'auto_entered:desc',
      'unpaid_booking:asc',
      'unpaid_booking:desc',
      'comps:asc',
      'comps:desc',
      'available:asc',
      'available:desc',
      'screen:asc',
      'screen:desc',
      'occ_percentage:asc',
      'occ_percentage:desc'
    )
    .default('date:desc')
    .messages({
      'string.base': 'Sort must be a string',
      'any.only': 'Sort must be a valid occupancy sort option',
    }),

  business_unit_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Business unit ID must be a number',
    'number.integer': 'Business unit ID must be an integer',
    'number.positive': 'Business unit ID must be a positive number',
  }),

  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});
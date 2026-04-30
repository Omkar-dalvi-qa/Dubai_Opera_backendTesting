import Joi from 'joi';

export const getVoucherReportQuerySchema = Joi.object({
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

  is_all: Joi.string().default('false').messages({
    'string.base': 'Show all records must be a string',
  }),

  sort: Joi.string()
    .valid(
      'voucher_name:asc',
      'voucher_name:desc',
      'voucher_code:asc',
      'voucher_code:desc',
      'booking_id:asc',
      'booking_id:desc',

      'event_name:asc',
      'event_name:desc',
      'event_date:asc',
      'event_date:desc',
      'event_location:asc',
      'event_location:desc',
      'event_time:asc',
      'event_time:desc',

      'customer_name:asc',
      'customer_name:desc',

      'no_of_tickets:asc',
      'no_of_tickets:desc',
      'transaction_amt:asc',
      'transaction_amt:desc',
      'voucher_amt:asc',
      'voucher_amt:desc',
      'amt_paid:asc',
      'amt_paid:desc',

      'channels:asc',
      'channels:desc',
      'operator:asc',
      'operator:desc',

      'booking_datetime:asc',
      'booking_datetime:desc',
    )
    .default('booking_datetime:desc')
    .messages({
      'string.base': 'Sort must be a string',
      'any.only': 'Sort must be a valid sort option',
    }),

  business_unit_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Business unit ID must be a number',
    'number.integer': 'Business unit ID must be an integer',
    'number.positive': 'Business unit ID must be a positive number',
  }),

  user_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'User ID must be a number',
    'number.integer': 'User ID must be an integer',
    'number.positive': 'User ID must be a positive number',
  }),

  created_at_min: Joi.date().optional().messages({
    'date.base': 'Start date must be a valid date',
  }),

  created_at_max: Joi.date().optional().messages({
    'date.base': 'End date must be a valid date',
  }),
});
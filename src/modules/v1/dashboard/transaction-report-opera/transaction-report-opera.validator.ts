import Joi from 'joi';

export const getTransactionReportQuerySchema = Joi.object({
  /* ---------------- PAGINATION ---------------- */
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

  /* ---------------- SEARCH ---------------- */
  search: Joi.string().allow('').default('').messages({
    'string.base': 'Search must be a string',
  }),

  /* ---------------- FLAGS ---------------- */
  is_all: Joi.string().valid('true', 'false').default('false').messages({
    'any.only': 'is_all must be either true or false',
  }),

  /* ---------------- SORT ---------------- */
  sort: Joi.string()
    .valid(
      // IDs
      'ticket_no:asc',
      'ticket_no:desc',
      'order_number:asc',
      'order_number:desc',

      // Customer
      'first_name:asc',
      'first_name:desc',
      'last_name:asc',
      'last_name:desc',
      'full_name:asc',
      'full_name:desc',
      'email:asc',
      'email:desc',
      'nationality:asc',
      'nationality:desc',
      'city:asc',
      'city:desc',
      'country:asc',
      'country:desc',
      'county:asc',
      'county:desc',

      // Product
      'product_name:asc',
      'product_name:desc',
      'product_variant:asc',
      'product_variant:desc',

      // Pricing
      'sub_total:asc',
      'sub_total:desc',
      'discount_amount:asc',
      'discount_amount:desc',
      'tax_amount:asc',
      'tax_amount:desc',
      'grand_total:asc',
      'grand_total:desc',

      // Dates
      'fulfillment_datetime:asc',
      'fulfillment_datetime:desc',
      'event_start_datetime:asc',
      'event_start_datetime:desc',
      'event_end_datetime:asc',
      'event_end_datetime:desc',
      'created_on:asc',
      'created_on:desc',

      // Status / Category
      'status_reason:asc',
      'status_reason:desc',
      'payment_status:asc',
      'payment_status:desc',
      'booking_status:asc',
      'booking_status:desc',
      'visitor_category:asc',
      'visitor_category:desc',

      // Meta
      'ticket_generation_method:asc',
      'ticket_generation_method:desc',
      'partner:asc',
      'partner:desc',
      'sales_channel:asc',
      'sales_channel:desc',

      // Venue
      'zone_name:asc',
      'zone_name:desc',
      'gate_number:asc',
      'gate_number:desc',
      'seats:asc',
      'seats:desc',

      // External
      'external_ticket_no:asc',
      'external_ticket_no:desc'
    )
    .default('fulfillment_datetime:desc')
    .messages({
      'string.base': 'Sort must be a string',
      'any.only': 'Sort must be a valid sort option',
    }),

  /* ---------------- FILTERS ---------------- */
  user_id: Joi.alternatives()
    .try(
      Joi.number().integer().positive(),
      Joi.string().pattern(/^\d+(,\d+)*$/),
    )
    .optional()
    .messages({
      'alternatives.match': 'User ID must be a number or comma-separated numbers',
    }),

  payment_mode_id: Joi.alternatives()
    .try(
      Joi.number().integer().positive(),
      Joi.string().pattern(/^\d+(,\d+)*$/),
    )
    .optional()
    .messages({
      'alternatives.match':
        'Payment mode ID must be a number or comma-separated numbers',
    }),

  sale_channel_id: Joi.alternatives()
    .try(
      Joi.number().integer().positive(),
      Joi.string().pattern(/^\d+(,\d+)*$/),
    )
    .optional()
    .messages({
      'alternatives.match':
        'Sale channel ID must be a number or comma-separated numbers',
    }),

  external_distributor_id: Joi.alternatives()
    .try(
      Joi.number().integer().positive(),
      Joi.string().pattern(/^\d+(,\d+)*$/),
    )
    .optional()
    .messages({
      'alternatives.match':
        'External distributor ID must be a number or comma-separated numbers',
    }),

  payment_status: Joi.string()
    .pattern(/^(INITIATED|PAID|REFUNDED|VOID|FAILED)(,(INITIATED|PAID|REFUNDED|VOID|FAILED))*$/)
    .optional()
    .messages({
      'string.pattern.base':
        'Payment status must be valid enum value(s): INITIATED, PAID, REFUNDED, VOID, FAILED',
    }),

  created_at_min: Joi.date().optional().messages({
    'date.base': 'created_at_min must be a valid date',
  }),

  created_at_max: Joi.date().optional().messages({
    'date.base': 'created_at_max must be a valid date',
  }),
});

export const resendBookingEmailQuerySchema = Joi.object({
  order_number: Joi.string().trim().min(1).required().messages({
    'string.base': 'Order number must be a string',
    'string.empty': 'Order number is required',
    'any.required': 'Order number is required',
  }),
  email: Joi.string().trim().email().required().messages({
    'string.base': 'Email must be a string',
    'string.email': 'Email must be a valid email address',
    'string.empty': 'Email is required',
    'any.required': 'Email is required',
  }),
});

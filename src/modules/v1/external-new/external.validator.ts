import Joi from 'joi';

const idSchema = Joi.number().integer().positive().messages({
  'number.base': 'Must be a number',
  'number.integer': 'Must be an integer',
  'number.positive': 'Must be a positive number',
});

// Date format: YYYY-MM-DD
const dateStringSchema = Joi.string()
  .pattern(/^\d{4}-\d{2}-\d{2}$/)
  .messages({
    'string.pattern.base': 'Date must be in YYYY-MM-DD format',
  });

/**
 * Query validation for Get Products endpoint
 */
export const getProductsQuerySchema = Joi.object({
  search: Joi.string().allow('').optional().messages({
    'string.base': 'Search must be a string',
  }),
  product_type: Joi.string().valid('SINGLE', 'BUNDLE').optional().messages({
    'string.base': 'Product type must be a string',
    'any.only': 'Product type must be either SINGLE or BUNDLE',
  }),
  status: Joi.string().valid('DRAFT', 'PUBLISHED', 'ARCHIVED').optional().messages({
    'string.base': 'Status must be a string',
    'any.only': 'Status must be one of: DRAFT, PUBLISHED, ARCHIVED',
  }),
}).options({ abortEarly: false });

/**
 * Params validation for Get Products by Business Unit endpoint
 */
export const businessUnitIdParamsSchema = Joi.object({
  business_unit_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Business unit is required',
    'number.base': 'Business unit ID must be a number',
    'number.integer': 'Business unit ID must be an integer',
    'number.positive': 'Business unit ID must be a positive number',
  }),
});

/** Public policy: whether Socket.IO seat locking applies for a BU + sale channel */
export const seatLayoutSocketPolicyParamsSchema = Joi.object({
  business_unit_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Business unit ID must be a number',
    'number.integer': 'Business unit ID must be an integer',
    'number.positive': 'Business unit ID must be a positive number',
  }),
});

export const seatLayoutSocketPolicyQuerySchema = Joi.object({
  sale_channel_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'sale_channel_id must be a number',
    'number.integer': 'sale_channel_id must be an integer',
    'number.positive': 'sale_channel_id must be positive',
  }),
}).options({ abortEarly: false });

/**
 * Query validation for Get All Schedules endpoint
 */
export const getAllSchedulesQuerySchema = Joi.object({
  date_from: dateStringSchema.optional().messages({
    'string.pattern.base': 'Date from must be in YYYY-MM-DD format',
  }),
  date_to: dateStringSchema.optional().messages({
    'string.pattern.base': 'Date to must be in YYYY-MM-DD format',
  }),
  product_id: Joi.number().integer().optional().messages({
    'number.base': 'Product ID must be a number',
    'number.integer': 'Product ID must be an integer',
  }),
  date: dateStringSchema.optional().messages({
    'string.pattern.base': 'Date must be in YYYY-MM-DD format',
  }),
}).options({ abortEarly: false });

/**
 * Params validation for Get Schedule by Date + Product Id endpoint
 */
export const scheduleDateProductIdParamsSchema = Joi.object({
  date: dateStringSchema.required().messages({
    'any.required': 'Date is required',
    'string.pattern.base': 'Date must be in YYYY-MM-DD format',
  }),
  product_id: Joi.number().integer().required().messages({
    'any.required': 'Product ID is required',
    'number.base': 'Product ID must be a number',
    'number.integer': 'Product ID must be an integer',
  }),
});

/**
 * Params validation for External Booking Details endpoint
 */
export const transactionIdParamsSchema = Joi.object({
  transaction_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Transaction ID is required',
    'number.base': 'Transaction ID must be a number',
    'number.integer': 'Transaction ID must be an integer',
    'number.positive': 'Transaction ID must be a positive number',
  }),
});

const externalPostCheckoutAddonLineSchema = Joi.object({
  product_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Product ID is required',
    'number.base': 'Product ID must be a number',
    'number.integer': 'Product ID must be an integer',
    'number.positive': 'Product ID must be a positive number',
  }),
  schedule_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Schedule ID is required',
    'number.base': 'Schedule ID must be a number',
    'number.integer': 'Schedule ID must be an integer',
    'number.positive': 'Schedule ID must be a positive number',
  }),
  ticket_class_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Ticket class ID is required',
    'number.base': 'Ticket class ID must be a number',
    'number.integer': 'Ticket class ID must be an integer',
    'number.positive': 'Ticket class ID must be a positive number',
  }),
  ticket_type_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Ticket type ID is required',
    'number.base': 'Ticket type ID must be a number',
    'number.integer': 'Ticket type ID must be an integer',
    'number.positive': 'Ticket type ID must be a positive number',
  }),
  selected_addons: Joi.array()
    .items(
      Joi.object({
        id: Joi.number().integer().positive().required(),
        quantity: Joi.number().integer().min(1).optional(),
        price: Joi.number().min(0).optional(),
      }),
    )
    .default([]),
}).options({ abortEarly: false });

/** POST /external/book/:transaction_id/addons/reserve */
export const externalPostCheckoutAddonsReserveBodySchema = Joi.object({
  items: Joi.array().items(externalPostCheckoutAddonLineSchema).min(1).required().messages({
    'any.required': 'Items are required',
    'array.min': 'Items must contain at least one item',
  }),
}).options({ abortEarly: false });

/** POST /external/book/:transaction_id/addons/checkout */
export const externalPostCheckoutAddonsCheckoutBodySchema = Joi.object({
  items: Joi.array().items(externalPostCheckoutAddonLineSchema).min(1).required().messages({
    'any.required': 'Items are required',
    'array.min': 'Items must contain at least one item',
  }),
  customer_name: Joi.string().allow('').optional(),
  email: Joi.string().email().allow('').optional(),
  phone: Joi.string().allow('').optional(),
  payment_mode_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Payment mode is required',
    'number.base': 'Payment mode ID must be a number',
    'number.integer': 'Payment mode ID must be an integer',
    'number.positive': 'Payment mode ID must be a positive number',
  }),
  transaction_number: Joi.string().allow('', null).optional(),
  payment_notes: Joi.string().allow('', null).optional(),
  receiver_notes: Joi.string().allow('', null).optional(),
  sale_notes: Joi.string().allow('', null).optional(),
  staff_notes: Joi.string().allow('', null).optional(),
}).options({ abortEarly: false });

export const bookingDetailsByTransactionIdParamsSchema = Joi.object({
  transaction_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Transaction ID is required',
    'number.base': 'Transaction ID must be a number',
    'number.integer': 'Transaction ID must be an integer',
    'number.positive': 'Transaction ID must be a positive number',
  }),
  entity_type: Joi.string().valid('business_unit', 'location', 'sub_location').required().messages({
    'any.required': 'Entity type is required',
    'string.base': 'Entity type must be a string',
    'any.only': 'Entity type must be one of: business_unit, location, sub_location',
  }),
  entity_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Entity ID is required',
    'number.base': 'Entity ID must be a number',
    'number.integer': 'Entity ID must be an integer',
    'number.positive': 'Entity ID must be a positive number',
  }),
});
/**
 * Params validation for External Addons endpoint
 */
export const reservationIdParamsSchema = Joi.object({
  reservation_id: Joi.string().uuid({ version: ['uuidv4', 'uuidv7'] }).required().messages({ 'string.guid': 'reservation_id must be a valid UUID', 'any.required': 'reservation_id is required' }),
});

/**
 * Params for GET /external/events/reservation/:reservation_id/addons
 * (alias of reservationIdParamsSchema for event API documentation).
 */
export const eventReservationAddonsParamsSchema = reservationIdParamsSchema;

/**
 * Params validation for External Addons by Product endpoint
 */
export const productIdParamsSchema = Joi.object({
  product_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Product ID is required',
    'number.base': 'Product ID must be a number',
    'number.integer': 'Product ID must be an integer',
    'number.positive': 'Product ID must be a positive number',
  }),
});

export const productSlugParamsSchema = Joi.object({
  slug: Joi.string().trim().min(1).required().messages({
    'string.base': 'slug must be a string',
    'any.required': 'slug is required',
    'string.empty': 'slug is required',
  }),
}).options({ abortEarly: false });

/**
 * Query validation for Get Business Units endpoint
 */
export const getBusinessUnitsQuerySchema = Joi.object({
  search: Joi.string().allow('').optional().messages({
    'string.base': 'Search must be a string',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
}).options({ abortEarly: false });

/**
 * Body validation for External Reserve endpoint
 */
export const externalReserveBodySchema = Joi.object({
  expiry_time: Joi.date().iso().optional().allow(null, '').messages({
    'date.format': 'Expiry time must be a valid ISO date',
  }),
  reservation_items: Joi.array()
    .items(
      Joi.object({
        date: dateStringSchema.required().messages({
          'any.required': 'Date is required',
          'string.pattern.base': 'Date must be in YYYY-MM-DD format',
        }),
        category_id: Joi.string().allow('', null).optional(),
        product_id: Joi.number().integer().required().messages({
          'any.required': 'Product ID is required',
          'number.base': 'Product ID must be a number',
          'number.integer': 'Product ID must be an integer',
        }),
        ticket_class: Joi.object({
          id: idSchema.required().messages({
            'any.required': 'Ticket class ID is required',
          }),
          name: Joi.string().required().messages({
            'any.required': 'Ticket class name is required',
          }),
        }).required(),
        ticket_type: Joi.object({
          id: idSchema.required().messages({
            'any.required': 'Ticket type ID is required',
          }),
          name: Joi.string().required().messages({
            'any.required': 'Ticket type name is required',
          }),
        }).required(),
        price: Joi.number().required().messages({
          'any.required': 'Price is required',
          'number.base': 'Price must be a number',
        }),
        selcted_addons: Joi.array()
          .items(
            Joi.object({
              id: Joi.alternatives(Joi.number(), Joi.string()).required().messages({
                'any.required': 'Selected addon ID is required',
              }),
              quantity: Joi.number().integer().min(1).required().messages({
                'any.required': 'Selected addon quantity is required',
                'number.base': 'Selected addon quantity must be a number',
              }),
              price: Joi.number().required().messages({
                'any.required': 'Selected addon price is required',
                'number.base': 'Selected addon price must be a number',
              }),
            }),
          )
          .default([]),
        quantity: Joi.number().integer().min(1).required().messages({
          'any.required': 'Quantity is required',
          'number.base': 'Quantity must be a number',
          'number.integer': 'Quantity must be an integer',
        }),
        schedule_id: Joi.alternatives().try(idSchema, Joi.valid(null)).optional(),
      }),
    )
    .min(1)
    .required()
    .messages({
      'any.required': 'Reservation items are required',
      'array.min': 'Reservation items must contain at least one item',
    }),
}).options({ abortEarly: false });

export const externalCashCardReserveBodySchema = Joi.object({
  reservation_id: Joi.string().uuid({ version: ['uuidv4', 'uuidv7'] }).optional().messages({ 'string.guid': 'reservation_id must be a valid UUID' }),
  customer_name: Joi.string().allow('').required().messages({
    'any.required': 'Customer name is required',
    'string.base': 'Customer name must be a string',
  }),
  email: Joi.string().email().allow('').required().messages({
    'any.required': 'Email is required',
    'string.email': 'Email must be a valid email address',
  }),
  phone: Joi.string().allow('').required().messages({
    'any.required': 'Phone is required',
    'string.base': 'Phone must be a string',
  }),
  expiry_time: Joi.date().iso().optional().allow(null, '').messages({
    'date.format': 'Expiry time must be a valid ISO date',
  }),
  items: Joi.array()
    .items(
      Joi.object({
        product_id: Joi.number().integer().positive().required().messages({
          'any.required': 'Product ID is required',
          'number.base': 'Product ID must be a number',
          'number.integer': 'Product ID must be an integer',
          'number.positive': 'Product ID must be a positive number',
        }),
        quantity: Joi.number().integer().min(1).required().messages({
          'any.required': 'Quantity is required',
          'number.base': 'Quantity must be a number',
          'number.integer': 'Quantity must be an integer',
          'number.min': 'Quantity must be at least 1',
        }),
      }),
    )
    .min(1)
    .required()
    .messages({
      'any.required': 'Items are required',
      'array.min': 'Items must contain at least one item',
    }),
}).options({ abortEarly: false });

export const externalEmaarCustomerBodySchema = Joi.object({
  first_name: Joi.string().allow('').required().messages({
    'any.required': 'First name is required',
    'string.base': 'First name must be a string',
  }),
  last_name: Joi.string().allow('').required().messages({
    'any.required': 'Last name is required',
    'string.base': 'Last name must be a string',
  }),
  mobile: Joi.string().trim().min(1).required().messages({
    'any.required': 'Mobile is required',
    'string.base': 'Mobile must be a string',
    'string.empty': 'Mobile is required',
  }),
  email: Joi.string().email().trim().min(1).required().messages({
    'any.required': 'Email is required',
    'string.email': 'Email must be a valid email address',
    'string.empty': 'Email is required',
  }),
  emaar_id: Joi.string().trim().min(1).required().messages({
    'any.required': 'emaar_id is required',
    'string.base': 'emaar_id must be a string',
    'string.empty': 'emaar_id is required',
  }),
}).options({ abortEarly: false });

export const externalEmaarIdentityQuerySchema = Joi.object({
  emaar_id: Joi.string().trim().min(1).optional().messages({
    'string.base': 'emaar_id must be a string',
    'string.empty': 'emaar_id cannot be empty',
  }),
  email: Joi.string().email().trim().min(1).optional().messages({
    'string.email': 'Email must be a valid email address',
    'string.empty': 'Email cannot be empty',
  }),
})
  .or('emaar_id', 'email')
  .options({ abortEarly: false });

/**
 * Body validation for External Book endpoint (wraps POS createTransaction)
 */
export const externalBookBodySchema = Joi.object({
  reservation_id: Joi.string().uuid({ version: ['uuidv4', 'uuidv7'] }).required().messages({ 'string.guid': 'reservation_id must be a valid UUID', 'any.required': 'reservation_id is required' }),
  pos_user_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'POS user ID must be a number',
    'number.integer': 'POS user ID must be an integer',
    'number.positive': 'POS user ID must be a positive number',
  }),
  customer_name: Joi.string().allow('').required().messages({
    'any.required': 'Customer name is required',
    'string.base': 'Customer name must be a string',
  }),
  email: Joi.string().email().allow('').required().messages({
    'any.required': 'Email is required',
    'string.email': 'Email must be a valid email address',
  }),
  phone: Joi.string().allow('').required().messages({
    'any.required': 'Phone is required',
    'string.base': 'Phone must be a string',
  }),
  payment_mode_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Payment mode is required',
    'number.base': 'Payment mode ID must be a number',
    'number.integer': 'Payment mode ID must be an integer',
    'number.positive': 'Payment mode ID must be a positive number',
  }),
  terminal_id: Joi.number().integer().positive().optional().allow(null).messages({
    'number.base': 'Terminal ID must be a number',
    'number.integer': 'Terminal ID must be an integer',
    'number.positive': 'Terminal ID must be a positive number',
  }),
  payment_notes: Joi.string().allow('', null).optional(),
}).options({ abortEarly: false });

/**
 * Query validation for GET /external/courses (list courses by business unit)
 */
export const externalGetCoursesQuerySchema = Joi.object({
  business_unit_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Business unit is required',
    'number.base': 'Business unit ID must be a number',
    'number.integer': 'Business unit ID must be an integer',
    'number.positive': 'Business unit ID must be a positive number',
  }),
}).options({ abortEarly: false });

/**
 * Params validation for GET /external/courses/:courseId (get course by id)
 */
export const externalCourseIdParamsSchema = Joi.object({
  courseId: Joi.number().integer().positive().required().messages({
    'any.required': 'Course ID is required',
    'number.base': 'Course ID must be a number',
    'number.integer': 'Course ID must be an integer',
    'number.positive': 'Course ID must be a positive number',
  }),
}).options({ abortEarly: false });

export const getPosProductsQuerySchema = Joi.object({
  date: dateStringSchema.optional().messages({
    'string.pattern.base': 'Date must be in YYYY-MM-DD format',
  }),
  category_id: Joi.number().integer().optional().messages({
    'number.base': 'Category ID must be a number',
    'number.integer': 'Category ID must be an integer',
  }),
  product_type: Joi.string().valid('PRODUCT', 'COURSE').optional().messages({
    'string.base': 'Product type must be a string',
    'any.only': 'Product type must be either PRODUCT or COURSE',
  }),
  business_unit_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Business unit is required',
    'number.base': 'Business unit ID must be a number',
    'number.integer': 'Business unit ID must be an integer',
    'number.positive': 'Business unit ID must be a positive number',
  }),
}).options({ abortEarly: false });

export const getTimeSlotsQuerySchema = Joi.object({
  product_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Product ID is required',
    'number.base': 'Product ID must be a number',
    'number.integer': 'Product ID must be an integer',
    'number.positive': 'Product ID must be a positive number',
  }),
  class_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Class ID is required',
    'number.base': 'Class ID must be a number',
    'number.integer': 'Class ID must be an integer',
    'number.positive': 'Class ID must be a positive number',
  }),
  type_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Type ID is required',
    'number.base': 'Type ID must be a number',
    'number.integer': 'Type ID must be an integer',
    'number.positive': 'Type ID must be a positive number',
  }),
  date: dateStringSchema.required().messages({
    'any.required': 'Date is required',
    'string.pattern.base': 'Date must be in YYYY-MM-DD format',
  }),
}).options({ abortEarly: false });

export const getEventsQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).optional().messages({
    'number.base': 'Page must be a number',
    'number.integer': 'Page must be an integer',
    'number.min': 'Page must be at least 1',
  }),
  limit: Joi.number().integer().min(1).max(100).optional().messages({
    'number.base': 'Limit must be a number',
    'number.integer': 'Limit must be an integer',
    'number.min': 'Limit must be at least 1',
    'number.max': 'Limit must be less than or equal to 100',
  }),
  category_ids: Joi.string()
    .pattern(/^\d+(,\d+)*$/)
    .optional()
    .messages({
      'string.pattern.base': 'category_ids must be comma-separated numbers',
    }),
  screen_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'screen_id must be a number',
    'number.integer': 'screen_id must be an integer',
    'number.positive': 'screen_id must be a positive number',
  }),
  season: Joi.string()
    .pattern(/^\d{4}-(\d{2}|\d{4})$/)
    .optional()
    .messages({
      'string.pattern.base': 'season must be in YYYY-YY or YYYY-YYYY format',
    }),
  date: Joi.string()
    .pattern(/^\d{2}-\d{2}-\d{4}$/)
    .optional()
    .messages({
      'string.pattern.base': 'date must be in dd-mm-yyyy format',
    }),
  tags: Joi.string()
    .pattern(/^(upcoming|past)(,(upcoming|past))*$/)
    .optional()
    .messages({
      'string.pattern.base': 'tags can only contain comma-separated upcoming,past',
    }),
  locale: Joi.string()
    .trim()
    .max(32)
    .optional()
    .allow('')
    .messages({
      'string.max': 'locale must be at most 32 characters',
    }),
}).options({ abortEarly: false });

/**
 * GET /external/events/search
 * Search published events by name, cast & crew, and SEO fields.
 * Optional date filter (YYYY-MM-DD) restricts to events with at least one occurrence on that day.
 */
export const searchExternalEventsQuerySchema = Joi.object({
  search: Joi.string().trim().min(1).max(200).required().messages({
    'any.required': 'search is required',
    'string.base': 'search must be a string',
    'string.min': 'search must not be empty',
    'string.max': 'search must be at most 200 characters',
  }),
  date: dateStringSchema.optional().messages({
    'string.pattern.base': 'date must be in YYYY-MM-DD format',
  }),
  page: Joi.number().integer().min(1).optional().messages({
    'number.base': 'Page must be a number',
    'number.integer': 'Page must be an integer',
    'number.min': 'Page must be at least 1',
  }),
  limit: Joi.number().integer().min(1).max(100).optional().messages({
    'number.base': 'Limit must be a number',
    'number.integer': 'Limit must be an integer',
    'number.min': 'Limit must be at least 1',
    'number.max': 'Limit must be less than or equal to 100',
  }),
  locale: Joi.string()
    .trim()
    .max(32)
    .optional()
    .allow('')
    .messages({
      'string.max': 'locale must be at most 32 characters',
    }),
}).options({ abortEarly: false });

export const getEventsByProductIdsQuerySchema = Joi.object({
  product_ids: Joi.string()
    .pattern(/^\d+(,\d+)*$/)
    .required()
    .messages({
      'any.required': 'product_ids is required',
      'string.pattern.base': 'product_ids must be comma-separated numbers',
    }),
  locale: Joi.string()
    .trim()
    .max(32)
    .optional()
    .allow('')
    .messages({
      'string.max': 'locale must be at most 32 characters',
    }),
}).options({ abortEarly: false });

export const getSeriesBySlugQuerySchema = Joi.object({
  locale: Joi.string()
    .trim()
    .max(32)
    .optional()
    .allow('')
    .messages({
      'string.max': 'locale must be at most 32 characters',
    }),
}).options({ abortEarly: false });

export const eventSlugParamsSchema = Joi.object({
  slug: Joi.string().trim().min(1).required().messages({
    'string.base': 'slug must be a string',
    'any.required': 'slug is required',
    'string.empty': 'slug is required',
  }),
}).options({ abortEarly: false });

export const getEventBySlugQuerySchema = Joi.object({
  locale: Joi.string()
    .trim()
    .max(32)
    .optional()
    .allow('')
    .messages({
      'string.max': 'locale must be at most 32 characters',
    }),
}).options({ abortEarly: false });

/** POST /events/:slug — DRAFT events require `password` (400 DRAFT_PASSWORD_REQUIRED if missing; verified when provided). */
export const getEventBySlugBodySchema = Joi.object({
  password: Joi.string().trim().max(128).allow('', null).optional().messages({
    'string.max': 'password must be at most 128 characters',
  }),
})
  .options({ abortEarly: false })
  .default({});

/** POST /events/valid-offers — server time; optional customer; optional card_first6 + card_last4 for bank BIN check. */
export const getValidOffersBodySchema = Joi.object({
  slug: Joi.string().trim().min(1).required().messages({
    'string.base': 'slug must be a string',
    'any.required': 'slug is required',
    'string.empty': 'slug is required',
  }),
  customer_email: Joi.string().trim().email().max(320).optional().allow('', null).messages({
    'string.email': 'customer_email must be a valid email address',
  }),
  customer_phone: Joi.string().trim().max(64).optional().allow('', null),
  card_first6: Joi.string().trim().max(6).optional().allow('', null),
  card_last4: Joi.string().trim().max(4).optional().allow('', null),
  /** When ticket types are omitted, load all ticket classes and the first ticket type per class from this schedule’s price card (must belong to the event). */
  schedule_id: Joi.number().integer().positive().optional(),
  /** Same shape as POS `reservationSelectedSeats` (e.g. `pos_hold_ticket_class_id`, `pos_hold_ticket_type_id`, `pos_hold_product_id`). */
  selected_seats: Joi.array().items(Joi.object().unknown(true)).max(2000).optional(),
})
  .options({ abortEarly: false })
  .default({});

/** POST /external/events/apply-offer — apply voucher to reservation or preview pricing on synthetic seats. */
export const externalApplyOfferBodySchema = Joi.object({
  slug: Joi.string().trim().min(1).required().messages({
    'string.empty': 'slug is required',
    'any.required': 'slug is required',
  }),
  voucher_code: Joi.string().trim().min(1).required().messages({
    'string.empty': 'voucher_code is required',
    'any.required': 'voucher_code is required',
  }),
  reservation_id: Joi.string().uuid({ version: ['uuidv4', 'uuidv7'] }).optional(),
  schedule_id: Joi.number().integer().positive().optional(),
  customer_email: Joi.string().trim().email().max(320).optional().allow('', null),
  customer_phone: Joi.string().trim().max(64).optional().allow('', null),
  card_first6: Joi.string().trim().max(6).optional().allow('', null),
  card_last4: Joi.string().trim().max(4).optional().allow('', null),
  bank_id: Joi.number().integer().positive().optional(),
  selected_seats: Joi.array().items(Joi.object().unknown(true)).max(2000).optional().default([]),
})
  .options({ abortEarly: false })
  .custom((value, helpers) => {
    const rid = value.reservation_id;
    const hasReservation =
      rid !== undefined &&
      rid !== null &&
      typeof rid === 'number' &&
      Number.isInteger(rid) &&
      rid > 0;
    if (!hasReservation) {
      if (value.schedule_id === undefined || value.schedule_id === null || value.schedule_id <= 0) {
        return helpers.message({
          custom: 'schedule_id is required when reservation_id is omitted',
        });
      }
      const seats = value.selected_seats;
      if (!Array.isArray(seats) || seats.length === 0) {
        return helpers.message({
          custom: 'selected_seats must be a non-empty array when reservation_id is omitted',
        });
      }
    }
    const c6 = typeof value.card_first6 === 'string' ? value.card_first6 : '';
    const c4 = typeof value.card_last4 === 'string' ? value.card_last4 : '';
    const has6 = c6.length > 0;
    const has4 = c4.length > 0;
    if (has6 !== has4) {
      return helpers.message({
        custom: 'card_first6 and card_last4 must both be provided together or both omitted',
      });
    }
    if (has6 && (!/^\d{6}$/.test(c6) || !/^\d{4}$/.test(c4))) {
      return helpers.message({
        custom: 'card_first6 must be exactly 6 digits and card_last4 exactly 4 digits',
      });
    }
    return value;
  });

/** POST /external/events/remove-voucher — remove voucher from reservation or preview natural seat prices. */
export const externalRemoveVoucherBodySchema = Joi.object({
  slug: Joi.string().trim().min(1).required().messages({
    'string.empty': 'slug is required',
    'any.required': 'slug is required',
  }),
  voucher_code: Joi.string().trim().min(1).required().messages({
    'string.empty': 'voucher_code is required',
    'any.required': 'voucher_code is required',
  }),
  reservation_id: Joi.string().uuid({ version: ['uuidv4', 'uuidv7'] }).optional(),
  schedule_id: Joi.number().integer().positive().optional(),
  selected_seats: Joi.array().items(Joi.object().unknown(true)).max(2000).optional().default([]),
})
  .options({ abortEarly: false })
  .custom((value, helpers) => {
    const rid = value.reservation_id;
    const hasReservation =
      rid !== undefined &&
      rid !== null &&
      typeof rid === 'number' &&
      Number.isInteger(rid) &&
      rid > 0;
    if (!hasReservation) {
      if (value.schedule_id === undefined || value.schedule_id === null || value.schedule_id <= 0) {
        return helpers.message({
          custom: 'schedule_id is required when reservation_id is omitted',
        });
      }
      const seats = value.selected_seats;
      if (!Array.isArray(seats) || seats.length === 0) {
        return helpers.message({
          custom: 'selected_seats must be a non-empty array when reservation_id is omitted',
        });
      }
    }
    return value;
  });

export const getEventSeasonListQuerySchema = Joi.object({}).options({ abortEarly: false });

export const getEventSeriesListQuerySchema = Joi.object({}).options({ abortEarly: false });

export const getEventScreensQuerySchema = Joi.object({}).options({ abortEarly: false });

export const getEventSeatPriceBodySchema = Joi.object({
  price_card_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Price card ID is required',
    'number.base': 'Price card ID must be a number',
    'number.integer': 'Price card ID must be an integer',
    'number.positive': 'Price card ID must be a positive number',
  }),
  ticket_class_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Ticket class ID is required',
    'number.base': 'Ticket class ID must be a number',
    'number.integer': 'Ticket class ID must be an integer',
    'number.positive': 'Ticket class ID must be a positive number',
  }),
}).options({ abortEarly: false });

export const createEventReservationBodySchema = Joi.object({
  reservation_id: Joi.string().uuid({ version: ['uuidv4', 'uuidv7'] }).optional().messages({ 'string.guid': 'reservation_id must be a valid UUID' }),
  customer_name: Joi.string().allow('').required().messages({
    'any.required': 'Customer name is required',
    'string.base': 'Customer name must be a string',
  }),
  email: Joi.string().email().allow('').required().messages({
    'any.required': 'Email is required',
    'string.email': 'Email must be a valid email address',
  }),
  phone: Joi.string().allow('').required().messages({
    'any.required': 'Phone is required',
    'string.base': 'Phone must be a string',
  }),
  items: Joi.array()
    .items(
      Joi.object({
        product_id: Joi.number().integer().positive().required().messages({
          'any.required': 'Product ID is required',
          'number.base': 'Product ID must be a number',
          'number.integer': 'Product ID must be an integer',
          'number.positive': 'Product ID must be a positive number',
        }),
        schedule_id: Joi.number().integer().positive().required().messages({
          'any.required': 'Schedule ID is required',
          'number.base': 'Schedule ID must be a number',
          'number.integer': 'Schedule ID must be an integer',
          'number.positive': 'Schedule ID must be a positive number',
        }),
        ticket_class_id: Joi.number().integer().positive().required().messages({
          'any.required': 'Ticket class ID is required',
          'number.base': 'Ticket class ID must be a number',
          'number.integer': 'Ticket class ID must be an integer',
          'number.positive': 'Ticket class ID must be a positive number',
        }),
        ticket_type_id: Joi.number().integer().positive().required().messages({
          'any.required': 'Ticket type ID is required',
          'number.base': 'Ticket type ID must be a number',
          'number.integer': 'Ticket type ID must be an integer',
          'number.positive': 'Ticket type ID must be a positive number',
        }),
        quantity: Joi.number().integer().min(1).required().messages({
          'any.required': 'Quantity is required',
          'number.base': 'Quantity must be a number',
          'number.integer': 'Quantity must be an integer',
          'number.min': 'Quantity must be at least 1',
        }),
        base_price_card_id: Joi.number().integer().positive().allow(null).optional(),
        is_deleted: Joi.boolean().optional(),
        addons: Joi.array()
          .items(
            Joi.object({
              id: Joi.number().integer().positive().required(),
              quantity: Joi.number().integer().min(1).required(),
              price: Joi.number().min(0).optional(),
            }),
          )
          .optional(),
        selected_addons: Joi.array()
          .items(
            Joi.object({
              id: Joi.number().integer().positive().required(),
              quantity: Joi.number().integer().min(1).required(),
              price: Joi.number().min(0).optional(),
            }),
          )
          .optional(),
      }),
    )
    .min(1)
    .required()
    .messages({
      'any.required': 'Items are required',
      'array.min': 'Items must contain at least one item',
    }),
  selected_seats: Joi.array()
    .items(
      Joi.object({
        seat_id: Joi.number().integer().positive().optional(),
        seatId: Joi.number().integer().positive().optional(),
        sl_row_num: Joi.alternatives().try(Joi.number(), Joi.string()).optional(),
        row: Joi.alternatives().try(Joi.number(), Joi.string()).optional(),
        seat_row: Joi.string().optional(),
        sl_col_num: Joi.alternatives().try(Joi.number(), Joi.string()).optional(),
        col: Joi.alternatives().try(Joi.number(), Joi.string()).optional(),
        sl_seat_name: Joi.string().optional(),
        seat_number: Joi.string().optional(),
        label: Joi.string().optional(),
        seat_chart_id: Joi.string().allow('', null).optional(),
        chart_id: Joi.string().allow('', null).optional(),
        sl_zone_name: Joi.string().allow('', null).optional(),
        zone_name: Joi.string().allow('', null).optional(),
        seat_zone: Joi.string().allow('', null).optional(),
        zone_id: Joi.string().allow('', null).optional(),
        zoneId: Joi.string().allow('', null).optional(),
        seat_class_id: Joi.number().integer().positive().optional(),
        ticket_class_id: Joi.number().integer().positive().optional(),
        ticket_class: Joi.object({
          id: Joi.number().integer().positive().optional(),
        })
          .optional()
          .unknown(true),
      }).unknown(true),
    )
    .optional(),
}).options({ abortEarly: false });

export const redeemBookingBodySchema = Joi.object({
  transaction_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Transaction ID is required',
    'number.base': 'Transaction ID must be a number',
    'number.integer': 'Transaction ID must be an integer',
    'number.positive': 'Transaction ID must be a positive number',
  }),
  business_unit_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Business unit ID is required',
    'number.base': 'Business unit ID must be a number',
  }),
  product_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Product ID is required',
    'number.base': 'Product ID must be a number',
    'number.integer': 'Product ID must be an integer',
    'number.positive': 'Product ID must be a positive number',
  }),
  booking_ids: Joi.array().items(Joi.number().integer().positive()).required().messages({
    'any.required': 'Booking IDs are required',
    'array.items': 'Booking IDs must be an array of numbers',
    'array.min': 'Booking IDs must contain at least one booking ID',
    'number.base': 'Booking ID must be a number',
    'number.integer': 'Booking ID must be an integer',
    'number.positive': 'Booking ID must be a positive number',
  }),
}).options({ abortEarly: false });

export const externalCreateEventTransactionBodySchema = Joi.object({
  reservation_id: Joi.string().uuid({ version: ['uuidv4', 'uuidv7'] }).required().messages({ 'string.guid': 'reservation_id must be a valid UUID', 'any.required': 'reservation_id is required' }),
  customer_name: Joi.string().allow('').required().messages({
    'any.required': 'Customer name is required',
    'string.base': 'Customer name must be a string',
  }),
  email: Joi.string().email().allow('').required().messages({
    'any.required': 'Email is required',
    'string.email': 'Email must be a valid email address',
  }),
  phone: Joi.string().allow('').required().messages({
    'any.required': 'Phone is required',
    'string.base': 'Phone must be a string',
  }),
  payment_mode_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Payment mode is required',
    'number.base': 'Payment mode ID must be a number',
    'number.integer': 'Payment mode ID must be an integer',
    'number.positive': 'Payment mode ID must be a positive number',
  }),

  payment_notes: Joi.string().allow('', null).optional(),
}).options({ abortEarly: false });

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

export const getOrganiserEventsBodySchema = Joi.object({}).options({ abortEarly: false });

export const getOrganiserEventsQuerySchema = Joi.object({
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

export const organiserAnalyticsEventIdParamsSchema = Joi.object({
  event_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Event ID is required',
    'number.base': 'Event ID must be a number',
    'number.integer': 'Event ID must be an integer',
    'number.positive': 'Event ID must be a positive number',
  }),
}).options({ abortEarly: false });


export const getOrganiserAnalyticsEventByIdQuerySchema = Joi.object({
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
}).options({ abortEarly: false });

export const organiserEventDetailIdParamsSchema = Joi.object({
  event_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Event ID is required',
    'number.base': 'Event ID must be a number',
    'number.integer': 'Event ID must be an integer',
    'number.positive': 'Event ID must be a positive number',
  }),
}).options({ abortEarly: false });


export const getOrganiserEventDetailByIdQuerySchema = Joi.object({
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
  
}).options({ abortEarly: false });

export const getEventListForBlogCMSQuerySchema = Joi.object({}).options({ abortEarly: false });

export const getEventCategoriesQuerySchema = Joi.object({}).options({ abortEarly: false });

export const upgPaymentParamsSchema = Joi.object({
  reservation_id: Joi.string().uuid({ version: ['uuidv4', 'uuidv7'] }).required().messages({ 'string.guid': 'reservation_id must be a valid UUID', 'any.required': 'reservation_id is required' }),
});

export const upgPaymentBodySchema = Joi.object({
  payment_mode_id: Joi.number().integer().positive().required().messages({
    'any.required': 'payment_mode_id is required',
    'number.base': 'payment_mode_id must be a number',
    'number.positive': 'payment_mode_id must be a positive number',
  }),
  customer_name: Joi.string().trim().optional(),
  email: Joi.string().email().trim().optional(),
  phone: Joi.string().trim().optional(),
  encrypted_card: Joi.string().trim().optional(),
}).options({ abortEarly: false });
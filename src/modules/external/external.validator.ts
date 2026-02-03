import Joi from 'joi';

const idSchema = Joi.number().integer().positive().messages({
  'number.base': 'must be a number',
  'number.integer': 'must be an integer',
  'number.positive': 'must be a positive number',
});

// Date format: YYYY-MM-DD
const dateStringSchema = Joi.string()
  .pattern(/^\d{4}-\d{2}-\d{2}$/)
  .messages({
    'string.pattern.base': 'date must be in YYYY-MM-DD format',
  });

/**
 * Query validation for Get Products endpoint
 */
export const getProductsQuerySchema = Joi.object({
  search: Joi.string().allow('').optional().messages({
    'string.base': 'search must be a string',
  }),
  product_type: Joi.string().valid('SINGLE', 'BUNDLE').optional().messages({
    'string.base': 'product_type must be a string',
    'any.only': 'product_type must be either "SINGLE" or "BUNDLE"',
  }),
  status: Joi.string().valid('DRAFT', 'PUBLISHED', 'ARCHIVED').optional().messages({
    'string.base': 'status must be a string',
    'any.only': 'status must be one of: DRAFT, PUBLISHED, ARCHIVED',
  }),
}).options({ abortEarly: false });

/**
 * Params validation for Get Products by Business Unit endpoint
 */
export const businessUnitIdParamsSchema = Joi.object({
  business_unit_id: Joi.number().integer().positive().required().messages({
    'any.required': 'business_unit_id is required',
    'number.base': 'business_unit_id must be a number',
    'number.integer': 'business_unit_id must be an integer',
    'number.positive': 'business_unit_id must be a positive number',
  }),
});

/**
 * Query validation for Get All Schedules endpoint
 */
export const getAllSchedulesQuerySchema = Joi.object({
  date_from: dateStringSchema.optional().messages({
    'string.pattern.base': 'date_from must be in YYYY-MM-DD format',
  }),
  date_to: dateStringSchema.optional().messages({
    'string.pattern.base': 'date_to must be in YYYY-MM-DD format',
  }),
  product_id: Joi.number().integer().optional().messages({
    'number.base': 'product_id must be a number',
    'number.integer': 'product_id must be an integer',
  }),
  date: dateStringSchema.optional().messages({
    'string.pattern.base': 'date must be in YYYY-MM-DD format',
  }),
}).options({ abortEarly: false });

/**
 * Params validation for Get Schedule by Date + Product Id endpoint
 */
export const scheduleDateProductIdParamsSchema = Joi.object({
  date: dateStringSchema.required().messages({
    'any.required': 'date is required',
    'string.pattern.base': 'date must be in YYYY-MM-DD format',
  }),
  product_id: Joi.number().integer().required().messages({
    'any.required': 'product_id is required',
    'number.base': 'product_id must be a number',
    'number.integer': 'product_id must be an integer',
  }),
});

/**
 * Params validation for External Booking Details endpoint
 */
export const transactionIdParamsSchema = Joi.object({
  transaction_id: Joi.number().integer().positive().required().messages({
    'any.required': 'transaction_id is required',
    'number.base': 'transaction_id must be a number',
    'number.integer': 'transaction_id must be an integer',
    'number.positive': 'transaction_id must be a positive number',
  }),
});

/**
 * Params validation for External Addons endpoint
 */
export const reservationIdParamsSchema = Joi.object({
  reservation_id: Joi.number().integer().positive().required().messages({
    'any.required': 'reservation_id is required',
    'number.base': 'reservation_id must be a number',
    'number.integer': 'reservation_id must be an integer',
    'number.positive': 'reservation_id must be a positive number',
  }),
});

/**
 * Params validation for External Addons by Product endpoint
 */
export const productIdParamsSchema = Joi.object({
  product_id: Joi.number().integer().positive().required().messages({
    'any.required': 'product_id is required',
    'number.base': 'product_id must be a number',
    'number.integer': 'product_id must be an integer',
    'number.positive': 'product_id must be a positive number',
  }),
});

/**
 * Query validation for Get Business Units endpoint
 */
export const getBusinessUnitsQuerySchema = Joi.object({
  search: Joi.string().allow('').optional().messages({
    'string.base': 'search must be a string',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
}).options({ abortEarly: false });

/**
 * Body validation for External Reserve endpoint
 */
export const externalReserveBodySchema = Joi.object({
  expiry_time: Joi.date().iso().optional().allow(null, '').messages({
    'date.format': 'expiry_time must be a valid ISO date',
  }),
  reservation_items: Joi.array()
    .items(
      Joi.object({
        date: dateStringSchema.required().messages({
          'any.required': 'date is required',
          'string.pattern.base': 'date must be in YYYY-MM-DD format',
        }),
        category_id: Joi.string().allow('', null).optional(),
        product_id: Joi.number().integer().required().messages({
          'any.required': 'product_id is required',
          'number.base': 'product_id must be a number',
          'number.integer': 'product_id must be an integer',
        }),
        ticket_class: Joi.object({
          id: idSchema.required().messages({
            'any.required': 'ticket_class.id is required',
          }),
          name: Joi.string().required().messages({
            'any.required': 'ticket_class.name is required',
          }),
        }).required(),
        ticket_type: Joi.object({
          id: idSchema.required().messages({
            'any.required': 'ticket_type.id is required',
          }),
          name: Joi.string().required().messages({
            'any.required': 'ticket_type.name is required',
          }),
        }).required(),
        price: Joi.number().required().messages({
          'any.required': 'price is required',
          'number.base': 'price must be a number',
        }),
        selcted_addons: Joi.array()
          .items(
            Joi.object({
              id: Joi.alternatives(Joi.number(), Joi.string()).required().messages({
                'any.required': 'selcted_addons.id is required',
              }),
              quantity: Joi.number().integer().min(1).required().messages({
                'any.required': 'selcted_addons.quantity is required',
                'number.base': 'selcted_addons.quantity must be a number',
              }),
              price: Joi.number().required().messages({
                'any.required': 'selcted_addons.price is required',
                'number.base': 'selcted_addons.price must be a number',
              }),
            }),
          )
          .default([]),
        quantity: Joi.number().integer().min(1).required().messages({
          'any.required': 'quantity is required',
          'number.base': 'quantity must be a number',
          'number.integer': 'quantity must be an integer',
        }),
        schedule_id: idSchema.required().messages({
          'any.required': 'schedule_id is required',
        }),
      }),
    )
    .min(1)
    .required()
    .messages({
      'any.required': 'reservation_items is required',
      'array.min': 'reservation_items must contain at least one item',
    }),
}).options({ abortEarly: false });

/**
 * Body validation for External Book endpoint (wraps POS createTransaction)
 */
export const externalBookBodySchema = Joi.object({
  reservation_id: Joi.number().integer().positive().required().messages({
    'any.required': 'reservation_id is required',
    'number.base': 'reservation_id must be a number',
    'number.integer': 'reservation_id must be an integer',
    'number.positive': 'reservation_id must be a positive number',
  }),
  pos_user_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'pos_user_id must be a number',
    'number.integer': 'pos_user_id must be an integer',
    'number.positive': 'pos_user_id must be a positive number',
  }),
  customer_name: Joi.string().allow('').required().messages({
    'any.required': 'customer_name is required',
    'string.base': 'customer_name must be a string',
  }),
  email: Joi.string().email().allow('').required().messages({
    'any.required': 'email is required',
    'string.email': 'email must be a valid email',
  }),
  phone: Joi.string().allow('').required().messages({
    'any.required': 'phone is required',
    'string.base': 'phone must be a string',
  }),
  payment_mode_id: Joi.number().integer().positive().required().messages({
    'any.required': 'payment_mode_id is required',
    'number.base': 'payment_mode_id must be a number',
    'number.integer': 'payment_mode_id must be an integer',
    'number.positive': 'payment_mode_id must be a positive number',
  }),
  terminal_id: Joi.number().integer().positive().optional().allow(null).messages({
    'number.base': 'terminal_id must be a number',
    'number.integer': 'terminal_id must be an integer',
    'number.positive': 'terminal_id must be a positive number',
  }),
  payment_notes: Joi.string().allow('', null).optional(),
}).options({ abortEarly: false });

/**
 * Query validation for GET /external/courses (list courses by business unit)
 */
export const externalGetCoursesQuerySchema = Joi.object({
  business_unit_id: Joi.number().integer().positive().required().messages({
    'any.required': 'business_unit_id is required',
    'number.base': 'business_unit_id must be a number',
    'number.integer': 'business_unit_id must be an integer',
    'number.positive': 'business_unit_id must be a positive number',
  }),
}).options({ abortEarly: false });

/**
 * Params validation for GET /external/courses/:courseId (get course by id)
 */
export const externalCourseIdParamsSchema = Joi.object({
  courseId: Joi.number().integer().positive().required().messages({
    'any.required': 'courseId is required',
    'number.base': 'courseId must be a number',
    'number.integer': 'courseId must be an integer',
    'number.positive': 'courseId must be a positive number',
  }),
}).options({ abortEarly: false });

export const getPosProductsQuerySchema = Joi.object({
  date: dateStringSchema.optional().messages({
    'string.pattern.base': 'date must be in YYYY-MM-DD format',
  }),
  category_id: Joi.number().integer().optional().messages({
    'number.base': 'category_id must be a number',
    'number.integer': 'category_id must be an integer',
  }),
  product_type: Joi.string().valid('PRODUCT', 'COURSE').optional().messages({
    'string.base': 'product_type must be a string',
    'any.only': 'product_type must be either "PRODUCT" or "COURSE"',
  }),
  business_unit_id: Joi.number().integer().positive().required().messages({
    'any.required': 'business_unit_id is required',
    'number.base': 'business_unit_id must be a number',
    'number.integer': 'business_unit_id must be an integer',
    'number.positive': 'business_unit_id must be a positive number',
  }),
}).options({ abortEarly: false });

export const getTimeSlotsQuerySchema = Joi.object({
  product_id: Joi.number().integer().positive().required().messages({
    'any.required': 'product_id is required',
    'number.base': 'product_id must be a number',
    'number.integer': 'product_id must be an integer',
    'number.positive': 'product_id must be a positive number',
  }),
  class_id: Joi.number().integer().positive().required().messages({
    'any.required': 'class_id is required',
    'number.base': 'class_id must be a number',
    'number.integer': 'class_id must be an integer',
    'number.positive': 'class_id must be a positive number',
  }),
  type_id: Joi.number().integer().positive().required().messages({
    'any.required': 'type_id is required',
    'number.base': 'type_id must be a number',
    'number.integer': 'type_id must be an integer',
    'number.positive': 'type_id must be a positive number',
  }),
  date: dateStringSchema.required().messages({
    'any.required': 'date is required',
    'string.pattern.base': 'date must be in YYYY-MM-DD format',
  }),
}).options({ abortEarly: false });
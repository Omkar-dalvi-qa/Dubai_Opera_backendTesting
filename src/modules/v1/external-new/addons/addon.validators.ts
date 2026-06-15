import Joi from 'joi';

/** Params for GET /addons/list/:reservation_id */
export const reservationIdParamsSchema = Joi.object({
  reservation_id: Joi.string().uuid({ version: ['uuidv4', 'uuidv7'] }).required().messages({
    'string.guid': 'reservation_id must be a valid UUID',
    'any.required': 'reservation_id is required',
  }),
}).options({ abortEarly: false });

/** Params for post-checkout add-on routes keyed by order id. */
export const orderIdParamsSchema = Joi.object({
  order_id: Joi.string().trim().min(1).required().messages({
    'any.required': 'Order ID is required',
    'string.base': 'Order ID must be a string',
    'string.empty': 'Order ID is required',
  }),
}).options({ abortEarly: false });

const postCheckoutAddonLineSchema = Joi.object({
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

/** POST /addons/:order_id/reserve */
export const postCheckoutAddonsReserveBodySchema = Joi.object({
  items: Joi.array().items(postCheckoutAddonLineSchema).min(1).required().messages({
    'any.required': 'Items are required',
    'array.min': 'Items must contain at least one item',
  }),
}).options({ abortEarly: false });

/** POST /addons/:order_id/checkout */
export const postCheckoutAddonsCheckoutBodySchema = Joi.object({
  items: Joi.array().items(postCheckoutAddonLineSchema).min(1).required().messages({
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

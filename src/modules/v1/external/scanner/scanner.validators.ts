import Joi from 'joi';

export const bookingDetailsWithAddonParamsSchema = Joi.object({
  order_number: Joi.string().trim().min(1).required().messages({
    'any.required': 'Order number is required',
    'string.base': 'Order number must be a string',
    'string.empty': 'Order number is required',
  }),
  addon_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Addon ID is required',
    'number.base': 'Addon ID must be a number',
    'number.integer': 'Addon ID must be an integer',
    'number.positive': 'Addon ID must be a positive number',
  }),
});

export const redeemBookingsBodySchema = Joi.object({
  order_number: Joi.string().required().messages({
    'any.required': 'Order number is required',
    'string.base': 'Order number must be a string',
    'string.empty': 'Order number is required',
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

export const redeemAddonBodySchema = Joi.object({
  order_number: Joi.string().trim().min(1).required().messages({
    'any.required': 'Order number is required',
    'string.base': 'Order number must be a string',
    'string.empty': 'Order number is required',
  }),
  addon_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Addon ID is required',
    'number.base': 'Addon ID must be a number',
    'number.integer': 'Addon ID must be an integer',
    'number.positive': 'Addon ID must be a positive number',
  }),
  quantity: Joi.number().integer().min(1).required().messages({
    'any.required': 'Quantity is required',
    'number.base': 'Quantity must be a number',
    'number.integer': 'Quantity must be an integer',
    'number.min': 'Quantity must be at least 1',
  }),
}).options({ abortEarly: false });

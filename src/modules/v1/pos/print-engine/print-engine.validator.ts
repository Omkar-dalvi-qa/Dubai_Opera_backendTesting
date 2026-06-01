import Joi from 'joi';

export const getPrintDataQuerySchema = Joi.object({
  format_type: Joi.string().required().messages({
    'string.base': 'Format type must be a string',
    'any.required': 'Format type is required',
  }),
  order_number: Joi.string().required().messages({
    'string.base': 'Order number must be a string',
    'any.required': 'Order number is required',
  }),
}).options({ abortEarly: false });

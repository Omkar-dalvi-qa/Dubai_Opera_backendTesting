import Joi from 'joi';

export const getPrintDataQuerySchema = Joi.object({
  format_type: Joi.string().required().messages({
    'string.base': 'Format type must be a string',
    'any.required': 'Format type is required',
  }),
  transaction_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Transaction ID must be a number',
    'number.integer': 'Transaction ID must be an integer',
    'number.positive': 'Transaction ID must be a positive number',
    'any.required': 'Transaction ID is required',
  }),
}).options({ abortEarly: false });

import Joi from 'joi';

export const getPrintDataQuerySchema = Joi.object({
  format_type: Joi.string().required().messages({
    'string.base': 'format_type must be a string',
    'any.required': 'format_type is required',
  }),
  transaction_id: Joi.number().integer().positive().required().messages({
    'number.base': 'transaction_id must be a number',
    'number.integer': 'transaction_id must be an integer',
    'number.positive': 'transaction_id must be positive',
    'any.required': 'transaction_id is required',
  }),
}).options({ abortEarly: false });

import Joi from 'joi';

/** Query for GET /customer/health */

export const customerUpdateBodySchema = Joi.object({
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

export const getCartQuerySchema = Joi.object({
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

export const getBookingHistoryQuerySchema = getCartQuerySchema.keys({
  type: Joi.string().valid('past', 'upcoming').optional().messages({
    'any.only': 'type must be past or upcoming',
    'string.base': 'type must be a string',
  }),
});

export const getEventsByProductIdsQuerySchema = Joi.object({
  product_ids: Joi.string()
    .pattern(/^\d+(,\d+)*$/)
    .required()
    .messages({
      'any.required': 'product_ids is required',
      'string.pattern.base': 'product_ids must be comma-separated numbers',
    }),
  locale: Joi.string().trim().max(32).optional().allow('').messages({
    'string.max': 'locale must be at most 32 characters',
  }),
}).options({ abortEarly: false });

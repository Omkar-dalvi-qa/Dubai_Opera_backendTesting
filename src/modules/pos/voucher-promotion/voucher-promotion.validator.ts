import Joi from 'joi';

export const getOffersParamsSchema = Joi.object({
  reservation_id: Joi.number().integer().min(0).required().messages({
    'any.required': 'reservation_id is required',
    'number.base': 'reservation_id must be a number',
    'number.integer': 'reservation_id must be an integer',
    'number.min': 'reservation_id must be 0 or positive',
  }),
});

export const applyVoucherSchema = Joi.object({
  voucher_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'voucher_id must be a number',
    'number.integer': 'voucher_id must be an integer',
    'number.positive': 'voucher_id must be positive',
  }),
  voucher_code: Joi.string().optional().messages({
    'string.base': 'voucher_code must be a string',
  }),
  product_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'product_id must be a number',
    'number.integer': 'product_id must be an integer',
    'number.positive': 'product_id must be positive',
  }),
})
  .or('voucher_id', 'voucher_code')
  .messages({
    'object.missing': 'Either voucher_id or voucher_code is required',
  });

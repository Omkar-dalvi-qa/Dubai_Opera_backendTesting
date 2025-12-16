import Joi from 'joi';

// Bank Offer Schema - matches validation from BankOfferTab.tsx
export const bankOfferSchema = Joi.object({
  bank_id: Joi.number().integer().positive().required().messages({
    'number.base': 'bank_id must be a number',
    'number.integer': 'bank_id must be an integer',
    'number.positive': 'bank_id must be positive',
    'any.required': 'bank_id is required',
  }),
  card_networks: Joi.array().items(Joi.number().integer().positive()).min(0).optional().messages({
    'array.base': 'card_networks must be an array',
    'number.base': 'card_network_id must be a number',
    'number.integer': 'card_network_id must be an integer',
    'number.positive': 'card_network_id must be positive',
  }),
  bin_range_ids: Joi.array().items(Joi.number().integer().positive()).min(0).optional().messages({
    'array.base': 'bin_range_ids must be an array',
    'number.base': 'bin_range_id must be a number',
    'number.integer': 'bin_range_id must be an integer',
    'number.positive': 'bin_range_id must be positive',
  }),
});

export const getOffersParamsSchema = Joi.object({
  reservation_id: Joi.number().integer().min(0).required().messages({
    'any.required': 'reservation_id is required',
    'number.base': 'reservation_id must be a number',
    'number.integer': 'reservation_id must be an integer',
    'number.min': 'reservation_id must be 0 or positive',
  }),
});

export const applyVoucherSchema = Joi.object({
  voucher_id: Joi.number().integer().positive().optional().empty('').allow(null).messages({
    'number.base': 'voucher_id must be a number',
    'number.integer': 'voucher_id must be an integer',
    'number.positive': 'voucher_id must be positive',
  }),
  voucher_code: Joi.string().optional().empty('').allow(null).messages({
    'string.base': 'voucher_code must be a string',
  }),
  card_number: Joi.string().optional().empty('').allow(null).pattern(/^\d{6}xxxx\d{4}$/).messages({
    'string.base': 'card_number must be a string',
    'string.pattern.base': 'card_number must be in format: 123456xxxx1234',
  }),
})
  .or('voucher_id', 'voucher_code')
  .messages({
    'object.missing': 'Either voucher_id or voucher_code is required',
  });

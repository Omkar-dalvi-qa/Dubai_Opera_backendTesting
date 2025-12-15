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
  voucher_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'voucher_id must be a number',
    'number.integer': 'voucher_id must be an integer',
    'number.positive': 'voucher_id must be positive',
  }),
  voucher_code: Joi.string().optional().messages({
    'string.base': 'voucher_code must be a string',
  }),
})
  .or('voucher_id', 'voucher_code')
  .messages({
    'object.missing': 'Either voucher_id or voucher_code is required',
  });

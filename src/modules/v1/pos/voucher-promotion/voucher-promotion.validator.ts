import Joi from 'joi';

// Bank Offer Schema - matches validation from BankOfferTab.tsx
export const bankOfferSchema = Joi.object({
  bank_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Bank ID must be a number',
    'number.integer': 'Bank ID must be an integer',
    'number.positive': 'Bank ID must be a positive number',
    'any.required': 'Bank is required',
  }),
  card_networks: Joi.array().items(Joi.number().integer().positive()).min(0).optional().messages({
    'array.base': 'Card networks must be an array',
    'number.base': 'Card network ID must be a number',
    'number.integer': 'Card network ID must be an integer',
    'number.positive': 'Card network ID must be a positive number',
  }),
  bin_range_ids: Joi.array().items(Joi.number().integer().positive()).min(0).optional().messages({
    'array.base': 'BIN range IDs must be an array',
    'number.base': 'BIN range ID must be a number',
    'number.integer': 'BIN range ID must be an integer',
    'number.positive': 'BIN range ID must be a positive number',
  }),
});

export const getOffersByBankCardBodySchema = Joi.object({
  bank_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Bank ID must be a number',
    'number.integer': 'Bank ID must be an integer',
    'number.positive': 'Bank ID must be a positive number',
    'any.required': 'Bank ID is required',
  }),
  card_first6: Joi.string()
    .pattern(/^\d{6}$/)
    .required()
    .messages({
      'string.pattern.base': 'card_first6 must be exactly 6 digits',
      'any.required': 'card_first6 is required',
    }),
  card_last4: Joi.string()
    .pattern(/^\d{4}$/)
    .required()
    .messages({
      'string.pattern.base': 'card_last4 must be exactly 4 digits',
      'any.required': 'card_last4 is required',
    }),
});

export const getOffersParamsSchema = Joi.object({
  reservation_id: Joi.number().integer().min(0).required().messages({
    'any.required': 'Reservation ID is required',
    'number.base': 'Reservation ID must be a number',
    'number.integer': 'Reservation ID must be an integer',
    'number.min': 'Reservation ID must be 0 or greater',
  }),
});

export const getOffersByProductParamsSchema = Joi.object({
  product_id: Joi.number().integer().positive().required().messages({
    'any.required': 'product_id is required',
    'number.base': 'product_id must be a number',
    'number.integer': 'product_id must be an integer',
    'number.positive': 'product_id must be a positive number',
  }),
});

export const getOffersByProductQuerySchema = Joi.object({
  schedule_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'schedule_id must be a number',
    'number.integer': 'schedule_id must be an integer',
    'number.positive': 'schedule_id must be a positive number',
  }),
});

export const applyVoucherSchema = Joi.object({
  voucher_id: Joi.number().integer().positive().optional().empty('').allow(null).messages({
    'number.base': 'Voucher ID must be a number',
    'number.integer': 'Voucher ID must be an integer',
    'number.positive': 'Voucher ID must be a positive number',
  }),
  voucher_code: Joi.string().optional().empty('').allow(null).messages({
    'string.base': 'Voucher code must be a string',
  }),
  card_number: Joi.string().optional().empty('').allow(null).pattern(/^\d{6}xxxx\d{4}$/).messages({
    'string.base': 'Card number must be a string',
    'string.pattern.base': 'Card number must be in format 123456xxxx1234',
  }),
  bank_id: Joi.number().integer().positive().optional().allow(null).messages({
    'number.base': 'Bank ID must be a number',
    'number.integer': 'Bank ID must be an integer',
    'number.positive': 'Bank ID must be a positive number',
  }),
  card_first6: Joi.string()
    .optional()
    .empty('')
    .allow(null)
    .pattern(/^\d{6}$/)
    .messages({
      'string.pattern.base': 'card_first6 must be exactly 6 digits',
    }),
  card_last4: Joi.string()
    .optional()
    .empty('')
    .allow(null)
    .pattern(/^\d{4}$/)
    .messages({
      'string.pattern.base': 'card_last4 must be exactly 4 digits',
    }),
})
  .or('voucher_id', 'voucher_code')
  .messages({
    'object.missing': 'Either voucher ID or voucher code is required',
  });

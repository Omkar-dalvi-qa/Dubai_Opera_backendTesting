import Joi from 'joi';

const numberSchema = Joi.number().integer().positive().messages({
  'number.base': 'must be a number',
  'number.integer': 'must be an integer',
  'number.positive': 'must be positive',
});

const decimalSchema = Joi.number().min(0).messages({
  'number.base': 'must be a number',
  'number.min': 'must be greater than or equal to 0',
});

const positiveDecimalSchema = Joi.number().positive().messages({
  'number.base': 'must be a number',
  'number.positive': 'must be greater than 0',
});

// =======================================================
// CASH CARD VALIDATORS
// =======================================================

export const getAllCashCardsQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  search: Joi.string().allow('').default(''),
  is_all: Joi.string().default('false'),
  sort: Joi.string()
    .valid(
      'created_at:asc',
      'created_at:desc',
      'updated_at:asc',
      'updated_at:desc',
      'card_number:asc',
      'card_number:desc',
      'balance:asc',
      'balance:desc',
    )
    .default('created_at:desc'),
  status: Joi.string().optional(),
  card_type: Joi.string().optional(),
  business_unit_id: Joi.number().integer().optional(),
  mobile: Joi.string().allow('').optional(),
});

export const getCashCardsByUserQuerySchema = Joi.object({
  mobile: Joi.string().trim().min(1).optional().messages({
    'string.base': 'mobile must be a string',
    'string.empty': 'mobile cannot be empty',
  }),
  email: Joi.string().email().trim().min(1).optional().messages({
    'string.email': 'email must be a valid email address',
    'string.empty': 'email cannot be empty',
  }),
  identifier:  Joi.string().trim().min(1).optional().messages({
    'string.base': 'identifier must be a string',
    'string.empty': 'identifier cannot be empty',
  }),
  is_active: Joi.boolean().optional(),
})
  .or('mobile', 'email', 'identifier')
  .messages({
    'object.missing': 'Identifier is required',
  })
  .options({ abortEarly: false });

export const getCashCardProductsQuerySchema = Joi.object({
  card_mode: Joi.string().valid('new', 'recharge').optional().messages({
    'any.only': 'card_mode must be either "new" or "recharge"',
  }),
  status: Joi.string().valid('DRAFT', 'PUBLISHED', 'ARCHIVED').optional(),
  /** When set, return only this product (must be allowed for the distributor). */
  product_id: numberSchema.optional(),
});

export const getCashCardTransactionsQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(50),
  is_all: Joi.string().default('false'),
  search: Joi.string().allow('').optional(),
  sort: Joi.string()
    .valid('transaction_date:asc', 'transaction_date:desc', 'created_at:asc', 'created_at:desc')
    .default('transaction_date:desc'),
  transaction_type: Joi.string().optional(),
  card_id: Joi.number().integer().optional(),
});

export const cashCardIdParamsSchema = Joi.object({
  id: numberSchema.required(),
});

export const createCashCardBodySchema = Joi.object({
  card_type: Joi.string().default('standard'),
  business_unit_id: Joi.number().integer().optional(),
  location_id: Joi.number().integer().optional(),
  sub_location_id: Joi.number().integer().optional(),
  holder_name: Joi.string().max(255).optional(),
  holder_email: Joi.string().email().optional(),
  holder_phone: Joi.string().optional(),
  holder_age: Joi.number().integer().min(0).max(150).optional(),
  initial_balance: positiveDecimalSchema.optional().messages({
    'number.positive': 'initial_balance must be greater than 0',
  }), // Deprecated: use product_ids instead
  product_ids: Joi.array().items(numberSchema).min(1).optional(),
  card_serial: Joi.string().optional(),
  rfid_tag: Joi.string().optional(),
  barcode: Joi.string().optional(),
  expires_at: Joi.date().optional(),
  notes: Joi.string().optional(),
}).options({ abortEarly: false });

export const updateCashCardBodySchema = Joi.object({
  holder_name: Joi.string().max(255).optional(),
  holder_email: Joi.string().email().optional(),
  holder_phone: Joi.string().optional(),
  holder_age: Joi.number().integer().min(0).max(150).optional(),
  status: Joi.string().valid('active', 'inactive', 'blocked', 'expired', 'lost').optional(),
  expires_at: Joi.date().optional(),
  rfid_tag: Joi.string().optional(),
  card_serial: Joi.string().optional(),
  barcode: Joi.string().optional(),
  auto_recharge: Joi.boolean().optional(),
  auto_recharge_amount: decimalSchema.optional(),
  auto_recharge_threshold: decimalSchema.optional(),
  notes: Joi.string().optional(),
  is_active: Joi.boolean().optional(),
})
  .min(1)
  .options({ abortEarly: false });

export const rechargeCardBodySchema = Joi.object({
  card_id: numberSchema.optional(),
  card_number: Joi.string().optional(),
  card_serial: Joi.string().optional(),
  rfid_tag: Joi.string().optional(),
  barcode: Joi.string().optional(),
  product_ids: Joi.array().items(numberSchema).min(1).required(),
  payment_method: Joi.string().optional(),
  payment_reference: Joi.string().optional(),
  payment_mode_id: Joi.number().integer().optional(),
  customer_name: Joi.string().optional(),
  customer_email: Joi.string().email().optional(),
  customer_phone: Joi.string().optional(),
  description: Joi.string().optional(),
  notes: Joi.string().optional(),
})
  .custom((value, helpers) => {
    const hasCardIdentifier =
      Boolean(value.card_id) ||
      Boolean(value.card_number) ||
      Boolean(value.card_serial) ||
      Boolean(value.rfid_tag) ||
      Boolean(value.barcode);
    if (!hasCardIdentifier) {
      return helpers.error('any.required', {
        message: 'Either card_id or one card identifier is required',
      });
    }
    if (!value.product_ids || value.product_ids.length === 0) {
      return helpers.error('any.required', {
        message: 'product_ids is required and must contain at least one product id',
      });
    }
    return value;
  })
  .options({ abortEarly: false });

export const verifyCardPinBodySchema = Joi.object({
  card_id: numberSchema.required(),
  pin_code: Joi.string()
    .pattern(/^\d{4}$/)
    .required()
    .messages({
      'string.pattern.base': 'pin_code must be a 4 digit number',
    }),
  reservation_id: Joi.string().uuid({ version: ['uuidv4', 'uuidv7'] }).required(),
}).options({ abortEarly: false });

export const verifyCashCardPinExternalBodySchema = Joi.object({
  reservation_id: Joi.string().uuid({ version: ['uuidv4', 'uuidv7'] }).required(),
  pin_code: Joi.string()
    .pattern(/^\d{4}$/)
    .required()
    .messages({
      'string.pattern.base': 'pin_code must be a 4 digit number',
    }),
  card_id: numberSchema.optional(),
  card_number: Joi.string().trim().optional(),
})
  .custom((value, helpers) => {
    const hasId = value.card_id != null && Number(value.card_id) > 0;
    const hasNum = String(value.card_number ?? '').trim().length > 0;
    if (!hasId && !hasNum) {
      return helpers.message({ custom: 'card_id or card_number is required' });
    }
    return value;
  })
  .options({ abortEarly: false });

export const removeGiftCardBodySchema = Joi.object({
  reservation_id: Joi.string().uuid({ version: ['uuidv4', 'uuidv7'] }).required(),
  card_id: numberSchema.required(),
}).options({ abortEarly: false });

export const swipeCardBodySchema = Joi.object({
  card_number: Joi.string().optional(),
  card_serial: Joi.string().optional(),
  rfid_tag: Joi.string().optional(),
  barcode: Joi.string().optional(),
  vending_machine_id: numberSchema.required(),
  machine_config_id: numberSchema.optional(),
  auto_extend: Joi.boolean().default(false),
}).options({ abortEarly: false });

// =======================================================
// VENDING MACHINE VALIDATORS
// =======================================================

export const getAllVendingMachinesQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  search: Joi.string().allow('').default(''),
  is_all: Joi.string().default('false'),
  sort: Joi.string()
    .valid(
      'created_at:asc',
      'created_at:desc',
      'updated_at:asc',
      'updated_at:desc',
      'name:asc',
      'name:desc',
      'code:asc',
      'code:desc',
    )
    .default('created_at:desc'),
  status: Joi.string().optional(),
  machine_type: Joi.string().optional(),
  business_unit_id: Joi.number().integer().optional(),
});

export const vendingMachineIdParamsSchema = Joi.object({
  id: numberSchema.required(),
});

export const createVendingMachineBodySchema = Joi.object({
  business_unit_id: Joi.number().integer().optional(),
  location_id: Joi.number().integer().optional(),
  sub_location_id: Joi.number().integer().optional(),
  name: Joi.string().min(1).max(255).required(),
  code: Joi.string().min(1).max(100).required(),
  description: Joi.string().optional(),
  machine_type: Joi.string().required(),
  manufacturer: Joi.string().optional(),
  model: Joi.string().optional(),
  serial_number: Joi.string().optional(),
  status: Joi.string().valid('active', 'maintenance', 'out_of_order', 'retired').default('active'),
  installation_date: Joi.date().optional(),
  notes: Joi.string().optional(),
}).options({ abortEarly: false });

export const updateVendingMachineBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).optional(),
  code: Joi.string().min(1).max(100).optional(),
  description: Joi.string().optional(),
  machine_type: Joi.string().optional(),
  manufacturer: Joi.string().optional(),
  model: Joi.string().optional(),
  serial_number: Joi.string().optional(),
  status: Joi.string().valid('active', 'maintenance', 'out_of_order', 'retired').optional(),
  installation_date: Joi.date().optional(),
  last_maintenance: Joi.date().optional(),
  next_maintenance: Joi.date().optional(),
  notes: Joi.string().optional(),
  is_active: Joi.boolean().optional(),
})
  .min(1)
  .options({ abortEarly: false });

// =======================================================
// VENDING MACHINE CONFIG VALIDATORS
// =======================================================

export const vendingMachineConfigIdParamsSchema = Joi.object({
  id: numberSchema.required(),
});

export const createVendingMachineConfigBodySchema = Joi.object({
  vending_machine_id: numberSchema.required(),
  time_limit_minutes: numberSchema.required(),
  pricing_type: Joi.string().valid('PER_MINUTE', 'TOTAL_PRICE').required(),
  price_per_minute: decimalSchema.when('pricing_type', {
    is: 'PER_MINUTE',
    then: Joi.required(),
    otherwise: Joi.optional(),
  }),
  total_price: decimalSchema.when('pricing_type', {
    is: 'TOTAL_PRICE',
    then: Joi.required(),
    otherwise: Joi.optional(),
  }),
  min_card_balance: decimalSchema.optional(),
  valid_from: Joi.date().default('now'),
  valid_until: Joi.date().optional(),
}).options({ abortEarly: false });

export const updateVendingMachineConfigBodySchema = Joi.object({
  time_limit_minutes: numberSchema.optional(),
  pricing_type: Joi.string().valid('PER_MINUTE', 'TOTAL_PRICE').optional(),
  price_per_minute: decimalSchema.optional(),
  total_price: decimalSchema.optional(),
  min_card_balance: decimalSchema.optional(),
  is_active: Joi.boolean().optional(),
  valid_from: Joi.date().optional(),
  valid_until: Joi.date().optional(),
})
  .min(1)
  .options({ abortEarly: false });

// =======================================================
// PLAY SESSION VALIDATORS
// =======================================================

export const playSessionIdParamsSchema = Joi.object({
  id: numberSchema.required(),
});

export const endPlaySessionBodySchema = Joi.object({
  play_session_id: numberSchema.required(),
  refund_unused_time: Joi.boolean().default(false),
  notes: Joi.string().optional(),
}).options({ abortEarly: false });

export const markPlaySessionCompletedBodySchema = Joi.object({
  notes: Joi.string().optional(),
}).options({ abortEarly: false });

export const getAllPlaySessionsQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  search: Joi.string().allow('').default(''),
  sort: Joi.string()
    .valid('created_at:asc', 'created_at:desc', 'swipe_time:asc', 'swipe_time:desc')
    .default('created_at:desc'),
  status: Joi.string().optional(),
  cash_card_id: Joi.number().integer().optional(),
  vending_machine_id: Joi.number().integer().optional(),
});

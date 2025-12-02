import Joi from 'joi';

const stringOrNull = (max?: number) => {
  let schema = Joi.string()
    .allow(null, '')
    .custom(value => {
      if (value === '') {
        return null;
      }
      return value;
    });

  if (max) {
    schema = schema.max(max).messages({
      'string.max': `must not exceed ${max} characters`,
    });
  }

  return schema;
};

export const productIdParamsSchema = Joi.object({
  id: Joi.alternatives()
    .try(
      Joi.number().integer().positive().messages({
        'number.base': 'id must be a number',
        'number.integer': 'id must be an integer',
        'number.positive': 'id must be positive',
      }),
      Joi.string().valid('new'),
    )
    .required()
    .messages({
      'any.required': 'product id is required',
      'alternatives.match': 'product id must be a valid integer or "new"',
    }),
});

export const getAllProductsQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1).messages({
    'number.base': 'page must be a number',
    'number.integer': 'page must be an integer',
    'number.min': 'page must be at least 1',
  }),
  limit: Joi.number().integer().min(1).max(100).default(10).messages({
    'number.base': 'limit must be a number',
    'number.integer': 'limit must be an integer',
    'number.min': 'limit must be at least 1',
    'number.max': 'limit must not exceed 100',
  }),
  search: Joi.string().allow('').default('').messages({
    'string.base': 'search must be a string',
  }),
  is_all: Joi.boolean().default(false).messages({
    'boolean.base': 'is_all must be a boolean',
  }),
  sortBy: Joi.string()
    .valid('id', 'name', 'sku', 'created_at', 'updated_at')
    .default('created_at')
    .messages({
      'string.base': 'sortBy must be a string',
      'any.only': 'sortBy must be one of: id, name, sku, created_at, updated_at',
    }),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc').messages({
    'string.base': 'sortOrder must be a string',
    'any.only': 'sortOrder must be either "asc" or "desc"',
  }),
  product_type: Joi.string().valid('SINGLE', 'BUNDLE').allow(null, '').optional().messages({
    'string.base': 'product_type must be a string',
    'any.only': 'product_type must be one of: SINGLE, BUNDLE',
  }),
  status: Joi.string().valid('DRAFT', 'PUBLISHED', 'ARCHIVED').allow(null, '').optional().messages({
    'string.base': 'status must be a string',
    'any.only': 'status must be one of: DRAFT, PUBLISHED, ARCHIVED',
  }),
}).options({ abortEarly: false });

const bundleItemSchema = Joi.object({
  product_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'product_id must be a number',
    'number.integer': 'product_id must be an integer',
    'number.positive': 'product_id must be positive',
  }),
  quantity: Joi.number().integer().min(1).optional().messages({
    'number.base': 'quantity must be a number',
    'number.integer': 'quantity must be an integer',
    'number.min': 'quantity must be at least 1',
  }),
  isMandatory: Joi.boolean().optional(),
  discountType: Joi.string().valid('NONE', 'PERCENT', 'FIXED').optional(),
  discountValue: Joi.number().min(0).precision(2).optional(),
});

const productPriceSchema = Joi.object({
  channel: Joi.string().valid('POS', 'KIOSK', 'WEB', 'APP').required().messages({
    'any.required': 'channel is required',
    'any.only': 'channel must be one of: POS, KIOSK, WEB, APP',
  }),
  price_card_id: Joi.string().uuid().required().messages({
    'string.guid': 'price_card_id must be a valid UUID',
    'any.required': 'price_card_id is required',
  }),
});

const accessRuleSchema = Joi.object({
  rule_type: Joi.string()
    .valid('FIXED_DATE', 'DATE_RANGE', 'RELATIVE_DAYS', 'TIME_RANGE', 'USAGE_LIMIT')
    .required(),
  priority: Joi.number().integer().min(0).optional(),
  is_blocking_rule: Joi.boolean().optional(),
  is_stackable_rule: Joi.boolean().optional(),
  valid_from: Joi.string().isoDate().optional(),
  valid_to: Joi.string().isoDate().optional(),
  valid_days_from_issue: Joi.number().integer().min(0).optional(),
  // start_time: Joi.string()
  //   .pattern(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/)
  //   .optional(),
  // end_time: Joi.string()
  //   .pattern(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/)
  //   .optional(),
  time_slot_range_id: Joi.number().integer().positive().optional(),
  max_daily_usage: Joi.number().integer().min(0).optional(),
  max_hourly_usage: Joi.number().integer().min(0).optional(),
  max_total_usage: Joi.number().integer().min(0).optional(),
  date_overrides: Joi.array()
    .items(
      Joi.object({
        date: Joi.string().isoDate().required(),
        max_daily_uses_override: Joi.number().integer().min(0).optional(),
        is_blocked: Joi.boolean().optional(),
      }),
    )
    .optional(),
});

const pricingRuleSchema = Joi.object({
  rule_type: Joi.string().valid('DATE_RANGE', 'TIME_RANGE', 'DAYS', 'ALWAYS').required(),
  // adjustment_type: Joi.string().valid('FIXED', 'PERCENT').required(),
  // adjustment_value: Joi.number().required(),
  price_card_id: Joi.string().uuid().required().messages({
    'string.guid': 'price_card_id must be a valid UUID',
    'any.required': 'price_card_id is required',
  }),
  priority: Joi.number().integer().min(0).optional(),
  is_stackable_rule: Joi.boolean().optional(),
  days_of_week: Joi.array()
    .items(Joi.string().valid('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'))
    .optional(),
  valid_from: Joi.string().isoDate().optional(),
  valid_to: Joi.string().isoDate().optional(),
  // start_time: Joi.string()
  //   .pattern(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/)
  //   .optional(),
  // end_time: Joi.string()
  //   .pattern(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/)
  //   .optional(),
  time_slot_range_id: Joi.number().integer().positive().optional(),
  channel: Joi.string().valid('POS', 'KIOSK', 'WEB', 'APP').optional(),
  dates: Joi.array().items(Joi.string().isoDate()).optional(),
});

const productCapacitySchema = Joi.object({
  ticket_class_id: Joi.string().uuid().required().messages({
    'string.guid': 'ticket_class_id must be a valid UUID',
    'any.required': 'ticket_class_id is required',
  }),
  capacity: Joi.number().integer().min(0).required(),
  is_active: Joi.boolean().optional(),
});

export const createProductBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).required().messages({
    'any.required': 'name is required',
    'string.min': 'name must be at least 1 character long',
  }),
  description: stringOrNull(1000).optional(),
  shortDescription: stringOrNull(500).optional(),
  sku: Joi.string().min(1).max(100).required().messages({
    'any.required': 'sku is required',
  }),
  base_price_card_id: Joi.string().uuid().required().messages({
    'string.guid': 'base_price_card_id must be a valid UUID',
    'any.required': 'base_price_card_id is required',
  }),
  is_tax_inclusive: Joi.boolean().default(true),
  product_type: Joi.string().valid('SINGLE', 'BUNDLE').required().messages({
    'any.required': 'product_type is required',
  }),

  status: Joi.string().valid('DRAFT', 'PUBLISHED', 'ARCHIVED').default('DRAFT'),
  images: Joi.array().items(Joi.string().required()).optional(),
  addons: Joi.array().items(Joi.number().integer().positive()).optional(),
  attributes: Joi.array().items(Joi.number().integer().positive()).optional(),
  bundle_items: Joi.array().items(bundleItemSchema).optional(),
  product_prices: Joi.array().items(productPriceSchema).optional(),
  distribution_channel: Joi.array()
    .items(
      Joi.object({
        business_unit_id: Joi.string().uuid().required(),
        location_id: Joi.string().uuid().allow(null).optional(),
        sub_location_id: Joi.string().uuid().allow(null).optional(),
      }),
    )
    .optional(),
  access_rules: Joi.array().items(accessRuleSchema).optional(),
  pricing_rule: Joi.array().items(pricingRuleSchema).optional(),
  product_capacity: Joi.array().items(productCapacitySchema).optional(),
  product_time_slots: Joi.array().items(Joi.number().integer().positive()).optional(),
  business_unit_id: Joi.string().uuid().optional(),
  location_id: Joi.string().uuid().allow(null).optional(),
  sub_location_id: Joi.string().uuid().allow(null).optional(),
}).options({ abortEarly: false });

export const updateProductBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).optional(),
  description: stringOrNull(1000).optional(),
  shortDescription: stringOrNull(500).optional(),
  sku: Joi.string().min(1).max(100).optional(),
  base_price_card_id: Joi.string().uuid().optional(),
  is_tax_inclusive: Joi.boolean().optional(),
  product_type: Joi.string().valid('SINGLE', 'BUNDLE').optional(),
  status: Joi.string().valid('DRAFT', 'PUBLISHED', 'ARCHIVED').optional(),
  images: Joi.array().items(Joi.string().required()).optional(),
  addons: Joi.array().items(Joi.number().integer().positive()).optional(),
  attributes: Joi.array().items(Joi.number().integer().positive()).optional(),
  bundle_items: Joi.array().items(bundleItemSchema).optional(),
  product_prices: Joi.array().items(productPriceSchema).optional(),
  distribution_channel: Joi.array()
    .items(
      Joi.object({
        business_unit_id: Joi.string().uuid().required(),
        location_id: Joi.string().uuid().allow(null).optional(),
        sub_location_id: Joi.string().uuid().allow(null).optional(),
      }),
    )
    .optional(),
  access_rules: Joi.array().items(accessRuleSchema).optional(),
  pricing_rule: Joi.array().items(pricingRuleSchema).optional(),
  product_capacity: Joi.array().items(productCapacitySchema).optional(),
  product_time_slots: Joi.array().items(Joi.number().integer().positive()).optional(),
  business_unit_id: Joi.string().uuid().optional(),
  location_id: Joi.string().uuid().allow(null).optional(),
  sub_location_id: Joi.string().uuid().allow(null).optional(),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });

export const getAllTimeSlotRangesParamsSchema = Joi.object({
  business_unit_id: Joi.string().uuid().required().messages({
    'string.guid': 'business_unit_id must be a valid UUID',
    'any.required': 'business_unit_id is required',
  }),
  location_id: Joi.string().uuid().allow(null).optional().messages({
    'string.guid': 'location_id must be a valid UUID',
  }),
  sub_location_id: Joi.string().uuid().allow(null).optional().messages({
    'string.guid': 'sub_location_id must be a valid UUID',
  }),
}).options({ abortEarly: false });

import Joi from 'joi';

export const getAllPricingRulesQuerySchema = Joi.object({
  page: Joi.number().integer().positive().optional(),
  limit: Joi.number().integer().positive().optional(),
  search: Joi.string().optional(),
  sort: Joi.string().optional(),
  is_all: Joi.boolean().optional(),
  is_limited: Joi.boolean().optional(),
  filters: Joi.string().optional(), // JSON string that will be parsed
});

export const pricingRuleIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'id must be a number',
    'number.integer': 'id must be an integer',
    'number.positive': 'id must be positive',
    'any.required': 'id is required',
  }),
});

const pricingRuleTypeSchema = Joi.string().valid(
  'DATE_RANGE',
  'FIXED_DATE',
  'TIME_RANGE',
  'DAYS',
  'ALWAYS',
);

// Schema for individual product pricing rule (child)
const productPricingRuleSchema = Joi.object({
  id: Joi.number().integer().positive().optional(), // For updates
  name: Joi.string().allow('', null).optional(),
  description: Joi.string().allow('', null).optional(),
  ruleType: pricingRuleTypeSchema.required().messages({
    'any.required': 'ruleType is required for each pricing rule',
  }),
  price_card_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'price_card_id must be a number',
  }),
  business_unit_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'business_unit_id must be a number',
  }),
  validFrom: Joi.string().allow('', null).optional(),
  validTo: Joi.string().allow('', null).optional(),
  time_slot_range_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'time_slot_range_id must be a number',
  }),
  sale_channel_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'sale_channel_id must be a number',
  }),
  priority: Joi.number().integer().min(0).optional().default(0),
  isStackable: Joi.boolean().optional().default(false),
  isBlocking: Joi.boolean().optional().default(false),
  product_ids: Joi.array().items(Joi.number().integer().positive()).optional().default([]),
  fixed_date: Joi.string().allow('', null).optional(),
  days_of_week: Joi.array()
    .items(Joi.string().valid('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'))
    .optional()
    .default([]),
});

// Schema for pricing rule master (parent) - CREATE
export const createPricingRuleBodySchema = Joi.object({
  name: Joi.string().required().messages({
    'string.empty': 'name is required',
    'any.required': 'name is required',
  }),
  description: Joi.string().allow('', null).optional(),
  is_active: Joi.boolean().optional().default(true),
  productPricingRules: Joi.array().items(productPricingRuleSchema).optional().default([]),
});

// Schema for pricing rule master (parent) - UPDATE
export const updatePricingRuleBodySchema = Joi.object({
  name: Joi.string().optional(),
  description: Joi.string().allow('', null).optional(),
  is_active: Joi.boolean().optional(),
  productPricingRules: Joi.array().items(productPricingRuleSchema).optional(),
});

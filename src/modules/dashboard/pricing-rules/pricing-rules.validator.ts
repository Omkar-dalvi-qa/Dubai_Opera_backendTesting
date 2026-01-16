import Joi from 'joi';

export const getAllPricingRulesQuerySchema = Joi.object({
  page: Joi.number().integer().positive().optional(),
  limit: Joi.number().integer().positive().optional(),
  search: Joi.string().optional(),
  sort: Joi.string().valid('created_at:asc', 'created_at:desc', 'updated_at:asc', 'updated_at:desc', 'name:asc', 'name:desc', 'is_active:asc', 'is_active:desc', 'business_unit_id:asc', 'business_unit_id:desc', 'id:asc', 'id:desc').optional().default('created_at:desc'),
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

export const createPricingRuleBodySchema = Joi.object({
  name: Joi.string().optional(),
  description: Joi.string().optional(),
  ruleType: pricingRuleTypeSchema.required(),
  price_card_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'price_card_id must be a number',
  }),
  business_unit_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'business_unit_id must be a number',
  }),
  validFrom: Joi.string().optional(),
  validTo: Joi.string().optional(),
  time_slot_range_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'time_slot_range_id must be a number',
  }),
  sale_channel_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'sale_channel_id must be a number',
  }),
  priority: Joi.number().integer().min(0).optional(),
  isStackable: Joi.boolean().optional(),
  isBlocking: Joi.boolean().optional(),
  product_ids: Joi.array().items(Joi.number().integer().positive()).optional(),
  fixed_date: Joi.string().optional(),
  days_of_week: Joi.array()
    .items(Joi.string().valid('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'))
    .optional(),
});

export const updatePricingRuleBodySchema = Joi.object({
  name: Joi.string().optional(),
  description: Joi.string().optional(),
  ruleType: pricingRuleTypeSchema.optional(),
  price_card_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'price_card_id must be a number',
  }),
  business_unit_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'business_unit_id must be a number',
  }),
  validFrom: Joi.string().optional(),
  validTo: Joi.string().optional(),
  time_slot_range_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'time_slot_range_id must be a number',
  }),
  sale_channel_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'sale_channel_id must be a number',
  }),
  priority: Joi.number().integer().min(0).optional(),
  isStackable: Joi.boolean().optional(),
  isBlocking: Joi.boolean().optional(),
  product_ids: Joi.array().items(Joi.number().integer().positive()).optional(),
  fixed_date: Joi.string().optional(),
  days_of_week: Joi.array()
    .items(Joi.string().valid('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'))
    .optional(),
});

import Joi from 'joi';

export const getAllPricingRulesQuerySchema = Joi.object({
  page: Joi.number().integer().positive().optional().messages({
    'number.base': 'Page must be a number',
    'number.integer': 'Page must be an integer',
    'number.positive': 'Page must be a positive number',
  }),
  limit: Joi.number().integer().positive().optional().messages({
    'number.base': 'Limit must be a number',
    'number.integer': 'Limit must be an integer',
    'number.positive': 'Limit must be a positive number',
  }),
  search: Joi.string().optional().messages({
    'string.base': 'Search must be a string',
  }),
  sort: Joi.string().valid('created_at:asc', 'created_at:desc', 'updated_at:asc', 'updated_at:desc', 'name:asc', 'name:desc', 'is_active:asc', 'is_active:desc', 'business_unit_id:asc', 'business_unit_id:desc', 'id:asc', 'id:desc').optional().default('created_at:desc').messages({
    'string.base': 'Sort must be a string',
  }),
  is_all: Joi.boolean().optional().messages({
    'boolean.base': 'Show active only must be true or false',
  }),
  is_limited: Joi.boolean().optional().messages({
    'boolean.base': 'Limited view must be true or false',
  }),
  filters: Joi.string().optional().messages({
    'string.base': 'Filters must be a string',
  }),
});

export const pricingRuleIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'Pricing rule ID must be a number',
    'number.integer': 'Pricing rule ID must be an integer',
    'number.positive': 'Pricing rule ID must be a positive number',
    'any.required': 'Pricing rule ID is required',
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
  name: Joi.string().optional().messages({
    'string.base': 'Name must be a string',
  }),
  description: Joi.string().optional().messages({
    'string.base': 'Description must be a string',
  }),
  ruleType: pricingRuleTypeSchema.required().messages({
    'any.required': 'Rule type is required',
  }),
  price_card_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Price card ID must be a number',
  }),
  business_unit_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Business unit ID must be a number',
  }),
  validFrom: Joi.string().optional().messages({
    'string.base': 'Valid from must be a string',
  }),
  validTo: Joi.string().optional().messages({
    'string.base': 'Valid to must be a string',
  }),
  time_slot_range_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Time slot range ID must be a number',
  }),
  sale_channel_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Sale channel ID must be a number',
  }),
  priority: Joi.number().integer().min(0).optional().messages({
    'number.base': 'Priority must be a number',
    'number.min': 'Priority must be at least 0',
  }),
  isStackable: Joi.boolean().optional().messages({
    'boolean.base': 'Stackable must be true or false',
  }),
  isBlocking: Joi.boolean().optional().messages({
    'boolean.base': 'Blocking must be true or false',
  }),
  product_ids: Joi.array().items(Joi.number().integer().positive()).optional().messages({
    'array.base': 'Product IDs must be an array of numbers',
  }),
  fixed_date: Joi.string().optional().messages({
    'string.base': 'Fixed date must be a string',
  }),
  days_of_week: Joi.array()
    .items(Joi.string().valid('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'))
    .optional()
    .messages({
      'array.base': 'Days of week must be an array',
    }),
});

export const updatePricingRuleBodySchema = Joi.object({
  name: Joi.string().optional().messages({
    'string.base': 'Name must be a string',
  }),
  description: Joi.string().optional().messages({
    'string.base': 'Description must be a string',
  }),
  ruleType: pricingRuleTypeSchema.optional(),
  price_card_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Price card ID must be a number',
  }),
  business_unit_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Business unit ID must be a number',
  }),
  validFrom: Joi.string().optional().messages({
    'string.base': 'Valid from must be a string',
  }),
  validTo: Joi.string().optional().messages({
    'string.base': 'Valid to must be a string',
  }),
  time_slot_range_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Time slot range ID must be a number',
  }),
  sale_channel_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Sale channel ID must be a number',
  }),
  priority: Joi.number().integer().min(0).optional().messages({
    'number.base': 'Priority must be a number',
    'number.min': 'Priority must be at least 0',
  }),
  isStackable: Joi.boolean().optional().messages({
    'boolean.base': 'Stackable must be true or false',
  }),
  isBlocking: Joi.boolean().optional().messages({
    'boolean.base': 'Blocking must be true or false',
  }),
  product_ids: Joi.array().items(Joi.number().integer().positive()).optional().messages({
    'array.base': 'Product IDs must be an array of numbers',
  }),
  fixed_date: Joi.string().optional().messages({
    'string.base': 'Fixed date must be a string',
  }),
  days_of_week: Joi.array()
    .items(Joi.string().valid('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'))
    .optional()
    .messages({
      'array.base': 'Days of week must be an array',
    }),
});

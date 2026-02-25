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
  sort: Joi.string().optional().messages({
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
    'number.base': 'Pricing rule master ID must be a number',
    'number.integer': 'Pricing rule master ID must be an integer',
    'number.positive': 'Pricing rule master ID must be a positive number',
    'any.required': 'Pricing rule master ID is required',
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
  id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Rule ID must be a number',
  }),
  name: Joi.string().allow('', null).optional().messages({
    'string.base': 'Name must be a string',
  }),
  description: Joi.string().allow('', null).optional().messages({
    'string.base': 'Description must be a string',
  }),
  ruleType: pricingRuleTypeSchema.required().messages({
    'any.required': 'Rule type is required for each pricing rule',
  }),
  price_card_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Price card ID must be a number',
  }),
  business_unit_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Business unit ID must be a number',
  }),
  validFrom: Joi.string().allow('', null).optional().messages({
    'string.base': 'Valid from must be a string',
  }),
  validTo: Joi.string().allow('', null).optional().messages({
    'string.base': 'Valid to must be a string',
  }),
  time_slot_range_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Time slot range ID must be a number',
  }),
  sale_channel_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Sale channel ID must be a number',
  }),
  priority: Joi.number().integer().min(0).optional().default(0).messages({
    'number.base': 'Priority must be a number',
    'number.min': 'Priority must be at least 0',
  }),
  isStackable: Joi.boolean().optional().default(false).messages({
    'boolean.base': 'Stackable must be true or false',
  }),
  isBlocking: Joi.boolean().optional().default(false).messages({
    'boolean.base': 'Blocking must be true or false',
  }),
  product_ids: Joi.array().items(Joi.number().integer().positive()).optional().default([]).messages({
    'array.base': 'Product IDs must be an array of numbers',
  }),
  fixed_date: Joi.string().allow('', null).optional().messages({
    'string.base': 'Fixed date must be a string',
  }),
  days_of_week: Joi.array()
    .items(Joi.string().valid('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'))
    .optional()
    .default([])
    .messages({
      'array.base': 'Days of week must be an array',
    }),
});

// Schema for pricing rule master (parent) - CREATE
export const createPricingRuleBodySchema = Joi.object({
  name: Joi.string().required().messages({
    'string.empty': 'Pricing rule master name cannot be empty',
    'any.required': 'Pricing rule master name is required',
  }),
  description: Joi.string().allow('', null).optional().messages({
    'string.base': 'Description must be a string',
  }),
  is_active: Joi.boolean().optional().default(true).messages({
    'boolean.base': 'Active status must be true or false',
  }),
  productPricingRules: Joi.array().items(productPricingRuleSchema).optional().default([]).messages({
    'array.base': 'Product pricing rules must be an array',
  }),
});

// Schema for pricing rule master (parent) - UPDATE
export const updatePricingRuleBodySchema = Joi.object({
  name: Joi.string().optional().messages({
    'string.base': 'Name must be a string',
  }),
  description: Joi.string().allow('', null).optional().messages({
    'string.base': 'Description must be a string',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
  productPricingRules: Joi.array().items(productPricingRuleSchema).optional().messages({
    'array.base': 'Product pricing rules must be an array',
  }),
});

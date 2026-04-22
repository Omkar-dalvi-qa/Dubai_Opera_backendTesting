import Joi from 'joi';

export const getAllAccessRulesQuerySchema = Joi.object({
  page: Joi.number().integer().positive().optional(),
  limit: Joi.number().integer().positive().optional(),
  search: Joi.string().optional(),
  sort: Joi.string().optional(),
  is_all: Joi.boolean().optional(),
  is_limited: Joi.boolean().optional(),
  filters: Joi.string().optional(), // JSON string that will be parsed
});

export const accessRuleIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'Access rule ID must be a number',
    'number.integer': 'Access rule ID must be an integer',
    'number.positive': 'Access rule ID must be positive',
    'any.required': 'Access rule ID is required',
  }),
});

const accessRuleTypeSchema = Joi.string().valid(
  'FIXED_DATE',
  'DATE_RANGE',
  'RELATIVE_DAYS',
  'TIME_RANGE',
  'USAGE_LIMIT',
);

export const createAccessRuleBodySchema = Joi.object({
  ruleType: accessRuleTypeSchema.required(),
  validFrom: Joi.string().isoDate().allow(null).optional(),
  validTo: Joi.string().isoDate().allow(null).optional(),
  validDaysFromIssue: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Valid days from issue must be a number',
  }),
  time_slot_range_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Time slot range ID must be a number',
  }),
  maxDailyUses: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'Max daily uses must be a number',
  }),
  maxTotalUses: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'Max total uses must be a number',
  }),
  maxHourlyUses: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'Max hourly uses must be a number',
  }),
  priority: Joi.number().integer().min(0).optional(),
  isBlockingRule: Joi.boolean().optional(),
  isStackable: Joi.boolean().optional(),
  is_active: Joi.boolean().optional(),
  product_ids: Joi.array().items(Joi.number().integer().positive()).optional(),
  fixed_date: Joi.string().isoDate().optional(),
});

export const updateAccessRuleBodySchema = Joi.object({
  ruleType: accessRuleTypeSchema.optional(),
  validFrom: Joi.string().isoDate().allow(null).optional(),
  validTo: Joi.string().isoDate().allow(null).optional(),
  validDaysFromIssue: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Valid days from issue must be a number',
  }),
  time_slot_range_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Time slot range ID must be a number',
  }),
  maxDailyUses: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'Max daily uses must be a number',
  }),
  maxTotalUses: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'Max total uses must be a number',
  }),
  maxHourlyUses: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'Max hourly uses must be a number',
  }),
  priority: Joi.number().integer().min(0).optional(),
  isBlockingRule: Joi.boolean().optional(),
  isStackable: Joi.boolean().optional(),
  is_active: Joi.boolean().optional(),
  product_ids: Joi.array().items(Joi.number().integer().positive()).optional(),
  fixed_date: Joi.string().isoDate().optional(),
});


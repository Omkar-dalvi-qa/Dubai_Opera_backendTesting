import Joi from 'joi';

const numberSchema = Joi.number()
  .integer()
  .positive()
  .messages({
    'number.base': 'must be a number',
    'number.integer': 'must be an integer',
    'number.positive': 'must be positive',
  });

const nullableNumberSchema = Joi.number()
  .integer()
  .positive()
  .allow(null, '')
  .custom(value => {
    if (value === '') {
      return null;
    }
    return value;
  })
  .messages({
    'number.base': 'must be a number',
    'number.integer': 'must be an integer',
    'number.positive': 'must be positive',
  });

const decimalSchema = Joi.number().min(0).messages({
  'number.base': 'must be a number',
  'number.min': 'must be 0 or greater',
});

const positiveDecimalSchema = Joi.number().positive().messages({
  'number.base': 'must be a number',
  'number.positive': 'must be a positive number',
});

const intSchema = Joi.number().integer().min(0).messages({
  'number.base': 'must be a number',
  'number.integer': 'must be an integer',
  'number.min': 'must be at least 0',
});

// Common query schemas
export const paginationQuerySchema = Joi.object({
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
  search: Joi.string().allow('').optional().messages({
    'string.base': 'search must be a string',
  }),
}).options({ abortEarly: false });

// Tier schemas
export const tierIdParamsSchema = Joi.object({
  id: numberSchema.required().messages({
    'number.base': 'tier id must be a number',
    'number.integer': 'tier id must be an integer',
    'number.positive': 'tier id must be positive',
    'any.required': 'tier id is required',
  }),
});

export const createTierBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).required().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 1 character long',
    'string.max': 'name must not exceed 255 characters',
    'any.required': 'name is required',
  }),
  min_points: intSchema.required().messages({
    'any.required': 'min_points is required',
  }),
  max_points: intSchema.allow(null).optional(),
  earn_multiplier: Joi.number().positive().min(0.1).max(10).default(1.0).messages({
    'number.base': 'earn_multiplier must be a number',
    'number.positive': 'earn_multiplier must be positive',
    'number.min': 'earn_multiplier must be at least 0.1',
    'number.max': 'earn_multiplier must not exceed 10',
  }),
  redemption_cap: decimalSchema.allow(null).optional(),
  perks_json: Joi.object().allow(null).optional(),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
}).options({ abortEarly: false });

export const updateTierBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 1 character long',
    'string.max': 'name must not exceed 255 characters',
  }),
  min_points: intSchema.optional(),
  max_points: intSchema.allow(null).optional(),
  earn_multiplier: Joi.number().positive().min(0.1).max(10).optional().messages({
    'number.base': 'earn_multiplier must be a number',
    'number.positive': 'earn_multiplier must be positive',
    'number.min': 'earn_multiplier must be at least 0.1',
    'number.max': 'earn_multiplier must not exceed 10',
  }),
  redemption_cap: decimalSchema.allow(null).optional(),
  perks_json: Joi.object().allow(null).optional(),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });

// Member schemas
export const memberIdParamsSchema = Joi.object({
  id: numberSchema.required().messages({
    'number.base': 'member id must be a number',
    'number.integer': 'member id must be an integer',
    'number.positive': 'member id must be positive',
    'any.required': 'member id is required',
  }),
});

export const membersQuerySchema = paginationQuerySchema.keys({
  tier_id: nullableNumberSchema.optional(),
  min_points: intSchema.optional(),
  max_points: intSchema.optional(),
  sortBy: Joi.string()
    .valid('created_at', 'total_points', 'updated_at')
    .default('created_at')
    .messages({
      'string.base': 'sortBy must be a string',
      'any.only': 'sortBy must be one of: created_at, total_points, updated_at',
    }),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc').messages({
    'string.base': 'sortOrder must be a string',
    'any.only': 'sortOrder must be either "asc" or "desc"',
  }),
});

export const adjustPointsBodySchema = Joi.object({
  points: intSchema.required().messages({
    'any.required': 'points is required',
  }),
  reason: Joi.string().min(1).max(500).required().messages({
    'string.base': 'reason must be a string',
    'string.min': 'reason must be at least 1 character long',
    'string.max': 'reason must not exceed 500 characters',
    'any.required': 'reason is required',
  }),
  type: Joi.string().valid('ADJUST_ADD', 'ADJUST_DEDUCT').required().messages({
    'string.base': 'type must be a string',
    'any.only': 'type must be either "ADJUST_ADD" or "ADJUST_DEDUCT"',
    'any.required': 'type is required',
  }),
}).options({ abortEarly: false });

// Earn Rule schemas
export const earnRuleIdParamsSchema = Joi.object({
  id: numberSchema.required().messages({
    'number.base': 'earn rule id must be a number',
    'number.integer': 'earn rule id must be an integer',
    'number.positive': 'earn rule id must be positive',
    'any.required': 'earn rule id is required',
  }),
});

export const createEarnRuleBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).required().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 1 character long',
    'string.max': 'name must not exceed 255 characters',
    'any.required': 'name is required',
  }),
  min_spend_amount: Joi.number().min(0).default(0).messages({
    'number.base': 'min_spend_amount must be a number',
    'number.min': 'min_spend_amount must be 0 or greater',
  }),
  spend_per_point: positiveDecimalSchema.required().messages({
    'any.required': 'spend_per_point is required',
  }),
  base_points: intSchema.required().messages({
    'any.required': 'base_points is required',
  }),
  is_first_time_only: Joi.boolean().default(false).messages({
    'boolean.base': 'is_first_time_only must be a boolean',
  }),
  tier_id: nullableNumberSchema.optional(),
  valid_from: Joi.date().allow(null, '').optional().messages({
    'date.base': 'valid_from must be a valid date',
  }),
  valid_until: Joi.date().allow(null, '').optional().messages({
    'date.base': 'valid_until must be a valid date',
  }),
  expiry_days: intSchema.allow(null).optional().messages({
    'number.base': 'expiry_days must be a number',
    'number.integer': 'expiry_days must be an integer',
    'number.min': 'expiry_days must be at least 0',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
}).options({ abortEarly: false });

export const updateEarnRuleBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 1 character long',
    'string.max': 'name must not exceed 255 characters',
  }),
  min_spend_amount: Joi.number().min(0).optional().messages({
    'number.base': 'min_spend_amount must be a number',
    'number.min': 'min_spend_amount must be 0 or greater',
  }),
  spend_per_point: positiveDecimalSchema.optional(),
  base_points: intSchema.optional(),
  is_first_time_only: Joi.boolean().optional().messages({
    'boolean.base': 'is_first_time_only must be a boolean',
  }),
  tier_id: nullableNumberSchema.optional(),
  valid_from: Joi.date().allow(null, '').optional().messages({
    'date.base': 'valid_from must be a valid date',
  }),
  valid_until: Joi.date().allow(null, '').optional().messages({
    'date.base': 'valid_until must be a valid date',
  }),
  expiry_days: intSchema.allow(null).optional().messages({
    'number.base': 'expiry_days must be a number',
    'number.integer': 'expiry_days must be an integer',
    'number.min': 'expiry_days must be at least 0',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });

// Redemption Rule schemas
export const redemptionRuleIdParamsSchema = Joi.object({
  id: numberSchema.required().messages({
    'number.base': 'redemption rule id must be a number',
    'number.integer': 'redemption rule id must be an integer',
    'number.positive': 'redemption rule id must be positive',
    'any.required': 'redemption rule id is required',
  }),
});

export const createRedemptionRuleBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).required().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 1 character long',
    'string.max': 'name must not exceed 255 characters',
    'any.required': 'name is required',
  }),
  tier_id: nullableNumberSchema.optional(),
  point_value_in_inr: positiveDecimalSchema.required().messages({
    'any.required': 'point_value_in_inr is required',
  }),
  min_redeem_points: intSchema.allow(null).optional(),
  max_redeem_points: intSchema.allow(null).optional(),
  daily_cap_points: intSchema.allow(null).optional(),
  weekly_cap_points: intSchema.allow(null).optional(),
  monthly_cap_points: intSchema.allow(null).optional(),
  yearly_cap_points: intSchema.allow(null).optional(),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
}).options({ abortEarly: false });

export const updateRedemptionRuleBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 1 character long',
    'string.max': 'name must not exceed 255 characters',
  }),
  tier_id: nullableNumberSchema.optional(),
  point_value_in_inr: positiveDecimalSchema.optional(),
  min_redeem_points: intSchema.allow(null).optional(),
  max_redeem_points: intSchema.allow(null).optional(),
  daily_cap_points: intSchema.allow(null).optional(),
  weekly_cap_points: intSchema.allow(null).optional(),
  monthly_cap_points: intSchema.allow(null).optional(),
  yearly_cap_points: intSchema.allow(null).optional(),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });

// Dashboard schemas
export const dashboardMetricsQuerySchema = Joi.object({
  start_date: Joi.date().optional().messages({
    'date.base': 'start_date must be a valid date',
  }),
  end_date: Joi.date().optional().messages({
    'date.base': 'end_date must be a valid date',
  }),
}).options({ abortEarly: false });

export const recentActivityQuerySchema = Joi.object({
  limit: Joi.number().integer().min(1).max(50).default(10).messages({
    'number.base': 'limit must be a number',
    'number.integer': 'limit must be an integer',
    'number.min': 'limit must be at least 1',
    'number.max': 'limit must not exceed 50',
  }),
}).options({ abortEarly: false });

// Point Ledger schemas
export const pointLedgerQuerySchema = paginationQuerySchema.keys({
  type: Joi.string()
    .valid('EARN', 'REDEEM', 'ADJUST_ADD', 'ADJUST_DEDUCT', 'EXPIRED')
    .optional()
    .messages({
      'string.base': 'type must be a string',
      'any.only': 'type must be one of: EARN, REDEEM, ADJUST_ADD, ADJUST_DEDUCT, EXPIRED',
    }),
  start_date: Joi.date().optional().messages({
    'date.base': 'start_date must be a valid date',
  }),
  end_date: Joi.date().optional().messages({
    'date.base': 'end_date must be a valid date',
  }),
});

import Joi from 'joi';

const numberSchema = Joi.number()
  .integer()
  .positive()
  .messages({
    'number.base': 'Must be a number',
    'number.integer': 'Must be an integer',
    'number.positive': 'Must be a positive number',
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
    'number.base': 'Must be a number',
    'number.integer': 'Must be an integer',
    'number.positive': 'Must be a positive number',
  });

const decimalSchema = Joi.number().min(0).messages({
  'number.base': 'Must be a number',
  'number.min': 'Must be 0 or greater',
});

const positiveDecimalSchema = Joi.number().positive().messages({
  'number.base': 'Must be a number',
  'number.positive': 'Must be a positive number',
});

const intSchema = Joi.number().integer().min(0).messages({
  'number.base': 'Must be a number',
  'number.integer': 'Must be an integer',
  'number.min': 'Must be at least 0',
});

// Common query schemas
export const paginationQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1).messages({
    'number.base': 'Page must be a number',
    'number.integer': 'Page must be an integer',
    'number.min': 'Page must be at least 1',
  }),
  limit: Joi.number().integer().min(1).max(100).default(10).messages({
    'number.base': 'Limit must be a number',
    'number.integer': 'Limit must be an integer',
    'number.min': 'Limit must be at least 1',
    'number.max': 'Limit must not exceed 100',
  }),
  search: Joi.string().allow('').optional().messages({
    'string.base': 'Search must be a string',
  }),
}).options({ abortEarly: false });

// Tier schemas
export const tierIdParamsSchema = Joi.object({
  id: numberSchema.required().messages({
    'number.base': 'Tier ID must be a number',
    'number.integer': 'Tier ID must be an integer',
    'number.positive': 'Tier ID must be a positive number',
    'any.required': 'Tier ID is required',
  }),
});

export const createTierBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).required().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 1 character',
    'string.max': 'Name must not exceed 255 characters',
    'any.required': 'Name is required',
  }),
  min_points: intSchema.required().messages({
    'any.required': 'Min points is required',
  }),
  max_points: intSchema.allow(null).optional(),
  earn_multiplier: Joi.number().positive().min(0.1).max(10).default(1.0).messages({
    'number.base': 'Earn multiplier must be a number',
    'number.positive': 'Earn multiplier must be positive',
    'number.min': 'Earn multiplier must be at least 0.1',
    'number.max': 'Earn multiplier must not exceed 10',
  }),
  redemption_cap: decimalSchema.allow(null).optional(),
  perks_json: Joi.object().allow(null).optional(),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Active status must be true or false',
  }),
}).options({ abortEarly: false });

export const updateTierBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).optional().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 1 character',
    'string.max': 'Name must not exceed 255 characters',
  }),
  min_points: intSchema.optional(),
  max_points: intSchema.allow(null).optional(),
  earn_multiplier: Joi.number().positive().min(0.1).max(10).optional().messages({
    'number.base': 'Earn multiplier must be a number',
    'number.positive': 'Earn multiplier must be positive',
    'number.min': 'Earn multiplier must be at least 0.1',
    'number.max': 'Earn multiplier must not exceed 10',
  }),
  redemption_cap: decimalSchema.allow(null).optional(),
  perks_json: Joi.object().allow(null).optional(),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided to update the tier',
  })
  .options({ abortEarly: false });

// Member schemas
export const memberIdParamsSchema = Joi.object({
  id: numberSchema.required().messages({
    'number.base': 'Member ID must be a number',
    'number.integer': 'Member ID must be an integer',
    'number.positive': 'Member ID must be a positive number',
    'any.required': 'Member ID is required',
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
      'string.base': 'Sort by must be a string',
      'any.only': 'Sort by must be one of: created_at, total_points, updated_at',
    }),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc').messages({
    'string.base': 'Sort order must be a string',
    'any.only': 'Sort order must be either asc or desc',
  }),
});

export const adjustPointsBodySchema = Joi.object({
  points: intSchema.required().messages({
    'any.required': 'Points is required',
  }),
  reason: Joi.string().min(1).max(500).required().messages({
    'string.base': 'Reason must be a string',
    'string.min': 'Reason must be at least 1 character',
    'string.max': 'Reason must not exceed 500 characters',
    'any.required': 'Reason is required',
  }),
  type: Joi.string().valid('ADJUST_ADD', 'ADJUST_DEDUCT').required().messages({
    'string.base': 'Type must be a string',
    'any.only': 'Type must be either ADJUST_ADD or ADJUST_DEDUCT',
    'any.required': 'Type is required',
  }),
}).options({ abortEarly: false });

// Earn Rule schemas
export const earnRuleIdParamsSchema = Joi.object({
  id: numberSchema.required().messages({
    'number.base': 'Earn rule ID must be a number',
    'number.integer': 'Earn rule ID must be an integer',
    'number.positive': 'Earn rule ID must be a positive number',
    'any.required': 'Earn rule ID is required',
  }),
});

export const createEarnRuleBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).required().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 1 character',
    'string.max': 'Name must not exceed 255 characters',
    'any.required': 'Name is required',
  }),
  min_spend_amount: Joi.number().min(0).default(0).messages({
    'number.base': 'Min spend amount must be a number',
    'number.min': 'Min spend amount must be 0 or greater',
  }),
  spend_per_point: positiveDecimalSchema.required().messages({
    'any.required': 'Spend per point is required',
  }),
  base_points: intSchema.required().messages({
    'any.required': 'Base points is required',
  }),
  is_first_time_only: Joi.boolean().default(false).messages({
    'boolean.base': 'First time only must be true or false',
  }),
  tier_id: nullableNumberSchema.optional(),
  valid_from: Joi.date().allow(null, '').optional().messages({
    'date.base': 'Valid from must be a valid date',
  }),
  valid_until: Joi.date().allow(null, '').optional().messages({
    'date.base': 'Valid until must be a valid date',
  }),
  expiry_days: intSchema.allow(null).optional().messages({
    'number.base': 'Expiry days must be a number',
    'number.integer': 'Expiry days must be an integer',
    'number.min': 'Expiry days must be at least 0',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Active status must be true or false',
  }),
}).options({ abortEarly: false });

export const updateEarnRuleBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).optional().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 1 character',
    'string.max': 'Name must not exceed 255 characters',
  }),
  min_spend_amount: Joi.number().min(0).optional().messages({
    'number.base': 'Min spend amount must be a number',
    'number.min': 'Min spend amount must be 0 or greater',
  }),
  spend_per_point: positiveDecimalSchema.optional(),
  base_points: intSchema.optional(),
  is_first_time_only: Joi.boolean().optional().messages({
    'boolean.base': 'First time only must be true or false',
  }),
  tier_id: nullableNumberSchema.optional(),
  valid_from: Joi.date().allow(null, '').optional().messages({
    'date.base': 'Valid from must be a valid date',
  }),
  valid_until: Joi.date().allow(null, '').optional().messages({
    'date.base': 'Valid until must be a valid date',
  }),
  expiry_days: intSchema.allow(null).optional().messages({
    'number.base': 'Expiry days must be a number',
    'number.integer': 'Expiry days must be an integer',
    'number.min': 'Expiry days must be at least 0',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided to update the earn rule',
  })
  .options({ abortEarly: false });

// Redemption Rule schemas
export const redemptionRuleIdParamsSchema = Joi.object({
  id: numberSchema.required().messages({
    'number.base': 'Redemption rule ID must be a number',
    'number.integer': 'Redemption rule ID must be an integer',
    'number.positive': 'Redemption rule ID must be a positive number',
    'any.required': 'Redemption rule ID is required',
  }),
});

export const createRedemptionRuleBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).required().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 1 character',
    'string.max': 'Name must not exceed 255 characters',
    'any.required': 'Name is required',
  }),
  tier_id: nullableNumberSchema.optional(),
  point_value_in_inr: positiveDecimalSchema.required().messages({
    'any.required': 'Point value in INR is required',
  }),
  min_redeem_points: intSchema.allow(null).optional(),
  max_redeem_points: intSchema.allow(null).optional(),
  daily_cap_points: intSchema.allow(null).optional(),
  weekly_cap_points: intSchema.allow(null).optional(),
  monthly_cap_points: intSchema.allow(null).optional(),
  yearly_cap_points: intSchema.allow(null).optional(),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Active status must be true or false',
  }),
}).options({ abortEarly: false });

export const updateRedemptionRuleBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).optional().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 1 character',
    'string.max': 'Name must not exceed 255 characters',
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
    'boolean.base': 'Active status must be true or false',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided to update the redemption rule',
  })
  .options({ abortEarly: false });

// Dashboard schemas
export const dashboardMetricsQuerySchema = Joi.object({
  start_date: Joi.date().optional().messages({
    'date.base': 'Start date must be a valid date',
  }),
  end_date: Joi.date().optional().messages({
    'date.base': 'End date must be a valid date',
  }),
}).options({ abortEarly: false });

export const recentActivityQuerySchema = Joi.object({
  limit: Joi.number().integer().min(1).max(50).default(10).messages({
    'number.base': 'Limit must be a number',
    'number.integer': 'Limit must be an integer',
    'number.min': 'Limit must be at least 1',
    'number.max': 'Limit must not exceed 50',
  }),
}).options({ abortEarly: false });

// Point Ledger schemas
export const pointLedgerQuerySchema = paginationQuerySchema.keys({
  type: Joi.string()
    .valid('EARN', 'REDEEM', 'ADJUST_ADD', 'ADJUST_DEDUCT', 'EXPIRED')
    .optional()
    .messages({
      'string.base': 'Type must be a string',
      'any.only': 'Type must be one of: EARN, REDEEM, ADJUST_ADD, ADJUST_DEDUCT, EXPIRED',
    }),
  start_date: Joi.date().optional().messages({
    'date.base': 'Start date must be a valid date',
  }),
  end_date: Joi.date().optional().messages({
    'date.base': 'End date must be a valid date',
  }),
});

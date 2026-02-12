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

export const voucherPromotionIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive()
    .required()
    .messages({
      'number.base': 'voucher promotion id must be a number',
      'number.integer': 'voucher promotion id must be an integer',
      'number.positive': 'voucher promotion id must be positive',
      'any.required': 'voucher promotion id is required',
    }),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkVoucherPromotionQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'ids must be a string',
    'any.required': 'ids query parameter is required',
  }),
});

export const getAllVoucherPromotionsQuerySchema = Joi.object({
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
  sort: Joi.string().valid(
    'created_at:asc',
    'created_at:desc',
    'updated_at:asc',
    'updated_at:desc',
    'name:asc',
    'name:desc',
    'is_active:asc',
    'is_active:desc',
    'business_unit_id:asc',
    'business_unit_id:desc',
    'code:asc',
    'code:desc',
    'valid_from:asc',
    'valid_from:desc',
    'valid_until:asc',
    'valid_until:desc',
    'id:asc',
    'id:desc',
  ).default('created_at:desc').messages({
    'string.base': 'sort must be a string',
  }),
  is_limited: Joi.boolean().default(false).messages({
    'boolean.base': 'is_limited must be a boolean',
  }),
  voucher_status: Joi.string()
    .valid('DRAFT', 'ACTIVE', 'INACTIVE', 'SUSPENDED', 'EXPIRED', 'REDEEMED')
    .allow(null, '')
    .optional()
    .messages({
      'string.base': 'status must be a string',
      'any.only': 'status must be one of: DRAFT, ACTIVE, INACTIVE, SUSPENDED, EXPIRED, REDEEMED',
    }),
  voucher_type: Joi.string()
    .valid(
      'FIXED_AMOUNT',
      'PERCENTAGE',
      'COMPLEMENTARY',
      'PROMOTIONAL',
      'CORPORATE',
      'BXGY',
      'SPONSORED',
      'GIFT_CARD',
    )
    .allow(null, '')
    .optional()
    .messages({
      'string.base': 'type must be a string',
      'any.only':
        'type must be one of: FIXED_AMOUNT, PERCENTAGE, COMPLEMENTARY, PROMOTIONAL, CORPORATE, BXGY, SPONSORED, GIFT_CARD',
    }),
}).options({ abortEarly: false });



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

const applicabilityRuleSchema = Joi.object({
  business_unit_id: nullableNumberSchema.optional(),
  product_id: nullableNumberSchema.optional(),
  ticket_type_id: nullableNumberSchema.optional(),
  ticket_class_id: nullableNumberSchema.optional(),
  sale_channel_type_id: nullableNumberSchema.optional(),
});

// Usage Limits Schema
// Note: null, undefined, or 0 values are treated as unlimited (no limit)
const usageLimitsSchema = Joi.object({
  max_redemptions: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'max_redemptions must be a number',
    'number.integer': 'max_redemptions must be an integer',
    'number.min': 'max_redemptions must be at least 0',
  }),
  max_redemptions_per_day: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'max_redemptions_per_day must be a number',
    'number.integer': 'max_redemptions_per_day must be an integer',
    'number.min': 'max_redemptions_per_day must be at least 0',
  }),
  max_redemptions_per_week: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'max_redemptions_per_week must be a number',
    'number.integer': 'max_redemptions_per_week must be an integer',
    'number.min': 'max_redemptions_per_week must be at least 0',
  }),
  max_redemptions_per_month: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'max_redemptions_per_month must be a number',
    'number.integer': 'max_redemptions_per_month must be an integer',
    'number.min': 'max_redemptions_per_month must be at least 0',
  }),
  max_redemptions_per_year: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'max_redemptions_per_year must be a number',
    'number.integer': 'max_redemptions_per_year must be an integer',
    'number.min': 'max_redemptions_per_year must be at least 0',
  }),
  max_redemptions_per_user: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'max_redemptions_per_user must be a number',
    'number.integer': 'max_redemptions_per_user must be an integer',
    'number.min': 'max_redemptions_per_user must be at least 0',
  }),
  min_amount_per_redemption: Joi.number().min(0).precision(2).allow(null).optional().messages({
    'number.base': 'min_amount_per_redemption must be a number',
    'number.min': 'min_amount_per_redemption must be at least 0',
  }),
  min_tickets_per_redemption: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'min_tickets_per_redemption must be a number',
    'number.integer': 'min_tickets_per_redemption must be an integer',
    'number.min': 'min_tickets_per_redemption must be at least 0',
  }),
  allow_partial_redemption: Joi.boolean().default(false).messages({
    'boolean.base': 'allow_partial_redemption must be a boolean',
  }),
  combinable_with_offers: Joi.boolean().default(false).messages({
    'boolean.base': 'combinable_with_offers must be a boolean',
  }),
  combinable_with_bank_offers: Joi.boolean().default(false).messages({
    'boolean.base': 'combinable_with_bank_offers must be a boolean',
  }),
});

// Sponsor Schema
const sponsorSchema = Joi.object({
  name: Joi.string().min(1).max(255).required().messages({
    'any.required': 'sponsor name is required',
    'string.min': 'sponsor name must be at least 1 character long',
    'string.max': 'sponsor name must not exceed 255 characters',
  }),
  logo_url: stringOrNull().optional(),
  contact_person: stringOrNull(255).optional(),
  contact_number: stringOrNull(50).optional(),
  contact_email: Joi.string().email().allow(null, '').optional().messages({
    'string.email': 'contact_email must be a valid email',
  }),
  type: stringOrNull(100).optional(),
  sponsor_contribution: stringOrNull().optional(),
  invoice_number: stringOrNull(100).optional(),
  remarks: stringOrNull(1000).optional(),
  terms_conditions: stringOrNull().optional(),
});

// Notification Settings Schema
const notificationSettingsSchema = Joi.object({
  send_email: Joi.boolean().default(false).messages({
    'boolean.base': 'send_email must be a boolean',
  }),
  send_sms: Joi.boolean().default(false).messages({
    'boolean.base': 'send_sms must be a boolean',
  }),
  email_template_id: Joi.string().uuid().allow(null, '').optional().messages({
    'string.guid': 'email_template_id must be a valid UUID',
  }),
  sms_template_id: Joi.string().uuid().allow(null, '').optional().messages({
    'string.guid': 'sms_template_id must be a valid UUID',
  }),
  schedule_at: Joi.string().isoDate().allow(null, '').optional().messages({
    'string.isoDate': 'schedule_at must be a valid ISO date',
  }),
  status: Joi.string()
    .valid('PENDING', 'SCHEDULED', 'PARTIALLY_SENT', 'COMPLETED', 'FAILED')
    .optional()
    .messages({
      'string.base': 'status must be a string',
      'any.only': 'status must be one of: PENDING, SCHEDULED, PARTIALLY_SENT, COMPLETED, FAILED',
    }),
});

export const createVoucherPromotionBodySchema = Joi.object({
  // Basic Details
  code: Joi.string().min(1).max(100).required().messages({
    'any.required': 'code is required',
    'string.min': 'code must be at least 1 character long',
    'string.max': 'code must not exceed 100 characters',
  }),
  name: Joi.string().min(1).max(255).required().messages({
    'any.required': 'name is required',
    'string.min': 'name must be at least 1 character long',
    'string.max': 'name must not exceed 255 characters',
  }),
  description: stringOrNull(1000).optional(),
  business_unit_id: Joi.number().required().messages({
    'any.required': 'business_unit_id is required',
    'number.base': 'business_unit_id must be a number',
  }),
  voucher_status: Joi.string()
    .valid('DRAFT', 'ACTIVE', 'INACTIVE', 'SUSPENDED', 'EXPIRED', 'REDEEMED')
    .default('DRAFT')
    .messages({
      'string.base': 'voucher_status must be a string',
      'any.only':
        'voucher_status must be one of: DRAFT, ACTIVE, INACTIVE, SUSPENDED, EXPIRED, REDEEMED',
    }),
  voucher_type: Joi.string()
    .valid(
      'FIXED_AMOUNT',
      'PERCENTAGE',
      'COMPLEMENTARY',
      'PROMOTIONAL',
      'CORPORATE',
      'BXGY',
      'SPONSORED',
      'GIFT_CARD',
      'BANK_OFFER',
    )
    .optional()
    .messages({
      'string.base': 'voucher_type must be a string',
      'any.only':
        'voucher_type must be one of: FIXED_AMOUNT, PERCENTAGE, COMPLEMENTARY, PROMOTIONAL, CORPORATE, BXGY, SPONSORED, GIFT_CARD',
    }),
  start_date: Joi.string()
    .pattern(/^\d{4}-\d{2}-\d{2}$/)
    .required()
    .messages({
      'any.required': 'start_date is required',
      'string.pattern.base': 'start_date must be in YYYY-MM-DD format',
    }),
  start_time: Joi.string()
    .allow(null, '')
    .custom((value, helpers) => {
      if (!value || value === '') {
        return value; // Allow empty string or null
      }
      // Check if it's in HH:mm:ss format
      if (/^([0-1][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$/.test(value)) {
        return value;
      }
      // Check if it's in HH:mm format and convert to HH:mm:ss
      if (/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/.test(value)) {
        return `${value}:00`;
      }
      return helpers.error('string.pattern.base');
    })
    .optional()
    .messages({
      'string.pattern.base': 'start_time must be in HH:mm:ss or HH:mm format',
    }),
  end_date: Joi.string()
    .pattern(/^\d{4}-\d{2}-\d{2}$/)
    .required()
    .messages({
      'any.required': 'end_date is required',
      'string.pattern.base': 'end_date must be in YYYY-MM-DD format',
    }),
  end_time: Joi.string()
    .allow(null, '')
    .custom((value, helpers) => {
      if (!value || value === '') {
        return value; // Allow empty string or null
      }
      // Check if it's in HH:mm:ss format
      if (/^([0-1][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$/.test(value)) {
        return value;
      }
      // Check if it's in HH:mm format and convert to HH:mm:ss
      if (/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/.test(value)) {
        return `${value}:00`;
      }
      return helpers.error('string.pattern.base');
    })
    .optional()
    .messages({
      'string.pattern.base': 'end_time must be in HH:mm:ss or HH:mm format',
    }),
  // Legacy fields - allow but ignore (for backward compatibility)
  time_start: Joi.string().allow(null, '').optional().messages({
    'string.base': 'time_start is deprecated, use start_time instead',
  }),
  time_end: Joi.string().allow(null, '').optional().messages({
    'string.base': 'time_end is deprecated, use end_time instead',
  }),
  valid_days: Joi.array()
    .items(Joi.string().valid('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'))
    .min(0)
    .optional()
    .messages({
      'array.base': 'valid_days must be an array',
      'any.only': 'valid_days must contain only: MON, TUE, WED, THU, FRI, SAT, SUN',
    }),
  blackout_dates: Joi.array().items(Joi.string().isoDate()).min(0).optional().messages({
    'array.base': 'blackout_dates must be an array',
    'string.isoDate': 'blackout_dates must contain valid ISO dates',
  }),

  // Value Settings
  value_type: Joi.string()
    .valid('FIXED_AMOUNT', 'PERCENTAGE', 'COMPLEMENTARY', 'BXGY')
    .required()
    .messages({
      'any.required': 'value_type is required',
      'string.base': 'value_type must be a string',
      'any.only': 'value_type must be one of: FIXED_AMOUNT, PERCENTAGE, COMPLEMENTARY, BXGY',
    }),

  // FIXED_AMOUNT
  discount_amount: Joi.number().min(0).precision(2).allow(null).optional().messages({
    'number.base': 'discount_amount must be a number',
    'number.min': 'discount_amount must be at least 0',
  }),
  min_transaction_amount: Joi.number().min(0).precision(2).allow(null).optional().messages({
    'number.base': 'min_transaction_amount must be a number',
    'number.min': 'min_transaction_amount must be at least 0',
  }),

  // PERCENTAGE
  percent: Joi.number().min(0).max(100).precision(2).allow(null).optional().messages({
    'number.base': 'percent must be a number',
    'number.min': 'percent must be at least 0',
    'number.max': 'percent must not exceed 100',
  }),
  max_discount_amount: Joi.number().min(0).precision(2).allow(null).optional().messages({
    'number.base': 'max_discount_amount must be a number',
    'number.min': 'max_discount_amount must be at least 0',
  }),

  // COMPLEMENTARY (Free Ticket)
  ticket_quantity: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'ticket_quantity must be a number',
    'number.integer': 'ticket_quantity must be an integer',
    'number.min': 'ticket_quantity must be at least 0',
  }),
  max_free_tickets_txn: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'max_free_tickets_txn must be a number',
    'number.integer': 'max_free_tickets_txn must be an integer',
    'number.min': 'max_free_tickets_txn must be at least 0',
  }),
  ticket_type_id: nullableNumberSchema.optional().messages({
    'number.base': 'ticket_type_id must be a number',
    'number.integer': 'ticket_type_id must be an integer',
    'number.positive': 'ticket_type_id must be positive',
  }),
  ticket_class_id: nullableNumberSchema.optional().messages({
    'number.base': 'ticket_class_id must be a number',
    'number.integer': 'ticket_class_id must be an integer',
    'number.positive': 'ticket_class_id must be positive',
  }),
  applies_to: Joi.string()
    .valid('LOWEST_PRICED', 'HIGHEST_PRICED', 'SPECIFIC_TYPE')
    .allow(null, '')
    .optional()
    .messages({
      'string.base': 'applies_to must be a string',
      'any.only': 'applies_to must be one of: LOWEST_PRICED, HIGHEST_PRICED, SPECIFIC_TYPE',
    }),

  // BXGY (Buy X Get Y)
  buy_quantity: Joi.number().integer().min(1).allow(null).optional().messages({
    'number.base': 'buy_quantity must be a number',
    'number.integer': 'buy_quantity must be an integer',
    'number.min': 'buy_quantity must be at least 1',
  }),
  get_quantity: Joi.number().integer().min(1).allow(null).optional().messages({
    'number.base': 'get_quantity must be a number',
    'number.integer': 'get_quantity must be an integer',
    'number.min': 'get_quantity must be at least 1',
  }),
  max_free_tickets: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'max_free_tickets must be a number',
    'number.integer': 'max_free_tickets must be an integer',
    'number.min': 'max_free_tickets must be at least 0',
  }),
  bogo_type: Joi.string()
    .valid('SAME_TYPE', 'SAME_CLASS', 'ANY', 'SPECIFIC')
    .allow(null, '')
    .optional()
    .messages({
      'string.base': 'bogo_type must be a string',
      'any.only': 'bogo_type must be one of: SAME_TYPE, SAME_CLASS, ANY, SPECIFIC',
    }),
  bogo_ticket_type_id: nullableNumberSchema.optional(),
  bogo_ticket_class_id: nullableNumberSchema.optional(),
  custom_discount_percent: Joi.number()
    .min(0)
    .max(100)
    .precision(2)
    .allow(null)
    .optional()
    .messages({
      'number.base': 'custom_discount_percent must be a number',
      'number.min': 'custom_discount_percent must be at least 0',
      'number.max': 'custom_discount_percent must not exceed 100',
    }),

  // Applicability
  applicability: Joi.array().items(applicabilityRuleSchema).min(0).optional().default([]).messages({
    'array.base': 'applicability must be an array',
  }),

  // Usage Limits
  usage_limits: usageLimitsSchema.required().messages({
    'any.required': 'usage_limits is required',
  }),

  // Sponsors
  sponsors: Joi.array().items(sponsorSchema).min(0).optional().messages({
    'array.base': 'sponsors must be an array',
  }),

  // Notifications
  notifications: notificationSettingsSchema.optional(),

  // Bank Offers - required only when voucher_type is BANK_OFFER
  bank_offers: Joi.array()
    .items(
      Joi.object({
        bank_id: Joi.number().integer().positive().required().messages({
          'number.base': 'bank_id must be a number',
          'number.integer': 'bank_id must be an integer',
          'number.positive': 'bank_id must be positive',
          'any.required': 'bank_id is required',
        }),
        card_networks: Joi.array()
          .items(Joi.number().integer().positive())
          .min(0)
          .optional()
          .messages({
            'array.base': 'card_networks must be an array',
            'number.base': 'card_network_id must be a number',
          }),
        bin_range_ids: Joi.array()
          .items(Joi.number().integer().positive())
          .min(0)
          .optional()
          .messages({
            'array.base': 'bin_range_ids must be an array',
            'number.base': 'bin_range_id must be a number',
          }),
      }),
    )
    .custom((value, helpers) => {
      const { voucher_type, type } = helpers.state.ancestors[0];
      const effectiveType = voucher_type || type;

      if (effectiveType === 'BANK_OFFER') {
        if (!value || value.length === 0) {
          return helpers.error('any.required', {
            message: 'bank_offers is required when voucher_type is BANK_OFFER',
          });
        }
      } else if (value && value.length > 0) {
        return helpers.error('any.custom', {
          message: 'bank_offers can only be provided when voucher_type is BANK_OFFER',
        });
      }
      return value;
    })
    .optional()
    .allow(null)
    .messages({
      'array.base': 'bank_offers must be an array',
    }),
})
  .or('type', 'voucher_type')
  .messages({
    'object.missing': 'Either type or voucher_type is required',
  })
  .options({ abortEarly: false });

export const updateVoucherPromotionBodySchema = createVoucherPromotionBodySchema
  .fork(Object.keys(createVoucherPromotionBodySchema.describe()['keys'] || {}), schema =>
    schema.optional(),
  )
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });

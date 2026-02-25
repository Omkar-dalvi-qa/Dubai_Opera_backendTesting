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
      'string.max': `Must not exceed ${max} characters`,
    });
  }

  return schema;
};

export const voucherPromotionIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive()
    .required()
    .messages({
      'number.base': 'Voucher promotion ID must be a number',
      'number.integer': 'Voucher promotion ID must be an integer',
      'number.positive': 'Voucher promotion ID must be a positive number',
      'any.required': 'Voucher promotion ID is required',
    }),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkVoucherPromotionQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'Voucher promotion IDs must be a comma-separated string',
    'any.required': 'At least one voucher promotion ID is required',
  }),
});

export const getAllVoucherPromotionsQuerySchema = Joi.object({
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
  search: Joi.string().allow('').default('').messages({
    'string.base': 'Search must be a string',
  }),
  is_all: Joi.boolean().default(false).messages({
    'boolean.base': 'Show active only must be true or false',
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
    'string.base': 'Sort must be a string',
  }),
  is_limited: Joi.boolean().default(false).messages({
    'boolean.base': 'Limited view must be true or false',
  }),
  voucher_status: Joi.string()
    .valid('DRAFT', 'ACTIVE', 'INACTIVE', 'SUSPENDED', 'EXPIRED', 'REDEEMED')
    .allow(null, '')
    .optional()
    .messages({
      'string.base': 'Status must be a string',
      'any.only': 'Status must be one of: DRAFT, ACTIVE, INACTIVE, SUSPENDED, EXPIRED, REDEEMED',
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
      'string.base': 'Type must be a string',
      'any.only':
        'Type must be one of: FIXED_AMOUNT, PERCENTAGE, COMPLEMENTARY, PROMOTIONAL, CORPORATE, BXGY, SPONSORED, GIFT_CARD',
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
    'number.base': 'Must be a number',
    'number.integer': 'Must be an integer',
    'number.positive': 'Must be a positive number',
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
    'number.base': 'Max redemptions must be a number',
    'number.integer': 'Max redemptions must be an integer',
    'number.min': 'Max redemptions must be at least 0',
  }),
  max_redemptions_per_day: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'Max redemptions per day must be a number',
    'number.integer': 'Max redemptions per day must be an integer',
    'number.min': 'Max redemptions per day must be at least 0',
  }),
  max_redemptions_per_week: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'Max redemptions per week must be a number',
    'number.integer': 'Max redemptions per week must be an integer',
    'number.min': 'Max redemptions per week must be at least 0',
  }),
  max_redemptions_per_month: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'Max redemptions per month must be a number',
    'number.integer': 'Max redemptions per month must be an integer',
    'number.min': 'Max redemptions per month must be at least 0',
  }),
  max_redemptions_per_year: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'Max redemptions per year must be a number',
    'number.integer': 'Max redemptions per year must be an integer',
    'number.min': 'Max redemptions per year must be at least 0',
  }),
  max_redemptions_per_user: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'Max redemptions per user must be a number',
    'number.integer': 'Max redemptions per user must be an integer',
    'number.min': 'Max redemptions per user must be at least 0',
  }),
  min_amount_per_redemption: Joi.number().min(0).precision(2).allow(null).optional().messages({
    'number.base': 'Min amount per redemption must be a number',
    'number.min': 'Min amount per redemption must be at least 0',
  }),
  min_tickets_per_redemption: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'Min tickets per redemption must be a number',
    'number.integer': 'Min tickets per redemption must be an integer',
    'number.min': 'Min tickets per redemption must be at least 0',
  }),
  allow_partial_redemption: Joi.boolean().default(false).messages({
    'boolean.base': 'Allow partial redemption must be true or false',
  }),
  combinable_with_offers: Joi.boolean().default(false).messages({
    'boolean.base': 'Combinable with offers must be true or false',
  }),
  combinable_with_bank_offers: Joi.boolean().default(false).messages({
    'boolean.base': 'Combinable with bank offers must be true or false',
  }),
});

// Sponsor Schema
const sponsorSchema = Joi.object({
  name: Joi.string().min(1).max(255).required().messages({
    'any.required': 'Sponsor name is required',
    'string.min': 'Sponsor name must be at least 1 character',
    'string.max': 'Sponsor name must not exceed 255 characters',
  }),
  logo_url: stringOrNull().optional(),
  contact_person: stringOrNull(255).optional(),
  contact_number: stringOrNull(50).optional(),
  contact_email: Joi.string().email().allow(null, '').optional().messages({
    'string.email': 'Contact email must be a valid email address',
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
    'boolean.base': 'Send email must be true or false',
  }),
  send_sms: Joi.boolean().default(false).messages({
    'boolean.base': 'Send SMS must be true or false',
  }),
  email_template_id: Joi.string().uuid().allow(null, '').optional().messages({
    'string.guid': 'Email template ID must be a valid UUID',
  }),
  sms_template_id: Joi.string().uuid().allow(null, '').optional().messages({
    'string.guid': 'SMS template ID must be a valid UUID',
  }),
  schedule_at: Joi.string().isoDate().allow(null, '').optional().messages({
    'string.isoDate': 'Schedule at must be a valid ISO date',
  }),
  status: Joi.string()
    .valid('PENDING', 'SCHEDULED', 'PARTIALLY_SENT', 'COMPLETED', 'FAILED')
    .optional()
    .messages({
      'string.base': 'Status must be a string',
      'any.only': 'Status must be one of: PENDING, SCHEDULED, PARTIALLY_SENT, COMPLETED, FAILED',
    }),
});

export const createVoucherPromotionBodySchema = Joi.object({
  // Basic Details
  code: Joi.string().min(1).max(100).required().messages({
    'any.required': 'Code is required',
    'string.min': 'Code must be at least 1 character',
    'string.max': 'Code must not exceed 100 characters',
  }),
  name: Joi.string().min(1).max(255).required().messages({
    'any.required': 'Name is required',
    'string.min': 'Name must be at least 1 character',
    'string.max': 'Name must not exceed 255 characters',
  }),
  description: stringOrNull(1000).optional(),
  business_unit_id: Joi.number().required().messages({
    'any.required': 'Business unit is required',
    'number.base': 'Business unit ID must be a number',
  }),
  voucher_status: Joi.string()
    .valid('DRAFT', 'ACTIVE', 'INACTIVE', 'SUSPENDED', 'EXPIRED', 'REDEEMED')
    .default('DRAFT')
    .messages({
      'string.base': 'Voucher status must be a string',
      'any.only':
        'Voucher status must be one of: DRAFT, ACTIVE, INACTIVE, SUSPENDED, EXPIRED, REDEEMED',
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
      'string.base': 'Voucher type must be a string',
      'any.only':
        'Voucher type must be one of: FIXED_AMOUNT, PERCENTAGE, COMPLEMENTARY, PROMOTIONAL, CORPORATE, BXGY, SPONSORED, GIFT_CARD',
    }),
  start_date: Joi.string()
    .pattern(/^\d{4}-\d{2}-\d{2}$/)
    .required()
    .messages({
      'any.required': 'Start date is required',
      'string.pattern.base': 'Start date must be in YYYY-MM-DD format',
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
      'string.pattern.base': 'Start time must be in HH:mm:ss or HH:mm format',
    }),
  end_date: Joi.string()
    .pattern(/^\d{4}-\d{2}-\d{2}$/)
    .required()
    .messages({
      'any.required': 'End date is required',
      'string.pattern.base': 'End date must be in YYYY-MM-DD format',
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
      'string.pattern.base': 'End time must be in HH:mm:ss or HH:mm format',
    }),
  // Legacy fields - allow but ignore (for backward compatibility)
  time_start: Joi.string().allow(null, '').optional().messages({
    'string.base': 'Time start is deprecated, use start time instead',
  }),
  time_end: Joi.string().allow(null, '').optional().messages({
    'string.base': 'Time end is deprecated, use end time instead',
  }),
  valid_days: Joi.array()
    .items(Joi.string().valid('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'))
    .min(0)
    .optional()
    .messages({
      'array.base': 'Valid days must be an array',
      'any.only': 'Valid days must contain only: MON, TUE, WED, THU, FRI, SAT, SUN',
    }),
  blackout_dates: Joi.array().items(Joi.string().isoDate()).min(0).optional().messages({
    'array.base': 'Blackout dates must be an array',
    'string.isoDate': 'Blackout dates must contain valid ISO dates',
  }),

  // Value Settings
  value_type: Joi.string()
    .valid('FIXED_AMOUNT', 'PERCENTAGE', 'COMPLEMENTARY', 'BXGY')
    .required()
    .messages({
      'any.required': 'Value type is required',
      'string.base': 'Value type must be a string',
      'any.only': 'Value type must be one of: FIXED_AMOUNT, PERCENTAGE, COMPLEMENTARY, BXGY',
    }),

  // FIXED_AMOUNT
  discount_amount: Joi.number().min(0).precision(2).allow(null).optional().messages({
    'number.base': 'Discount amount must be a number',
    'number.min': 'Discount amount must be at least 0',
  }),
  min_transaction_amount: Joi.number().min(0).precision(2).allow(null).optional().messages({
    'number.base': 'Min transaction amount must be a number',
    'number.min': 'Min transaction amount must be at least 0',
  }),

  // PERCENTAGE
  percent: Joi.number().min(0).max(100).precision(2).allow(null).optional().messages({
    'number.base': 'Percent must be a number',
    'number.min': 'Percent must be at least 0',
    'number.max': 'Percent must not exceed 100',
  }),
  max_discount_amount: Joi.number().min(0).precision(2).allow(null).optional().messages({
    'number.base': 'Max discount amount must be a number',
    'number.min': 'Max discount amount must be at least 0',
  }),

  // COMPLEMENTARY (Free Ticket)
  ticket_quantity: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'Ticket quantity must be a number',
    'number.integer': 'Ticket quantity must be an integer',
    'number.min': 'Ticket quantity must be at least 0',
  }),
  max_free_tickets_txn: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'Max free tickets per transaction must be a number',
    'number.integer': 'Max free tickets per transaction must be an integer',
    'number.min': 'Max free tickets per transaction must be at least 0',
  }),
  ticket_type_id: nullableNumberSchema.optional().messages({
    'number.base': 'Ticket type ID must be a number',
    'number.integer': 'Ticket type ID must be an integer',
    'number.positive': 'Ticket type ID must be a positive number',
  }),
  ticket_class_id: nullableNumberSchema.optional().messages({
    'number.base': 'Ticket class ID must be a number',
    'number.integer': 'Ticket class ID must be an integer',
    'number.positive': 'Ticket class ID must be a positive number',
  }),
  applies_to: Joi.string()
    .valid('LOWEST_PRICED', 'HIGHEST_PRICED', 'SPECIFIC_TYPE')
    .allow(null, '')
    .optional()
    .messages({
      'string.base': 'Applies to must be a string',
      'any.only': 'Applies to must be one of: LOWEST_PRICED, HIGHEST_PRICED, SPECIFIC_TYPE',
    }),

  // BXGY (Buy X Get Y)
  buy_quantity: Joi.number().integer().min(1).allow(null).optional().messages({
    'number.base': 'Buy quantity must be a number',
    'number.integer': 'Buy quantity must be an integer',
    'number.min': 'Buy quantity must be at least 1',
  }),
  get_quantity: Joi.number().integer().min(1).allow(null).optional().messages({
    'number.base': 'Get quantity must be a number',
    'number.integer': 'Get quantity must be an integer',
    'number.min': 'Get quantity must be at least 1',
  }),
  max_free_tickets: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'Max free tickets must be a number',
    'number.integer': 'Max free tickets must be an integer',
    'number.min': 'Max free tickets must be at least 0',
  }),
  bogo_type: Joi.string()
    .valid('SAME_TYPE', 'SAME_CLASS', 'ANY', 'SPECIFIC')
    .allow(null, '')
    .optional()
    .messages({
      'string.base': 'BOGO type must be a string',
      'any.only': 'BOGO type must be one of: SAME_TYPE, SAME_CLASS, ANY, SPECIFIC',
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
      'number.base': 'Custom discount percent must be a number',
      'number.min': 'Custom discount percent must be at least 0',
      'number.max': 'Custom discount percent must not exceed 100',
    }),

  // Applicability
  applicability: Joi.array().items(applicabilityRuleSchema).min(0).optional().default([]).messages({
    'array.base': 'Applicability must be an array',
  }),

  // Usage Limits
  usage_limits: usageLimitsSchema.required().messages({
    'any.required': 'Usage limits are required',
  }),

  // Sponsors
  sponsors: Joi.array().items(sponsorSchema).min(0).optional().messages({
    'array.base': 'Sponsors must be an array',
  }),

  // Notifications
  notifications: notificationSettingsSchema.optional(),

  // Bank Offers - required only when voucher_type is BANK_OFFER
  bank_offers: Joi.array()
    .items(
      Joi.object({
        bank_id: Joi.number().integer().positive().required().messages({
          'number.base': 'Bank ID must be a number',
          'number.integer': 'Bank ID must be an integer',
          'number.positive': 'Bank ID must be a positive number',
          'any.required': 'Bank is required for each bank offer',
        }),
        card_networks: Joi.array()
          .items(Joi.number().integer().positive())
          .min(0)
          .optional()
          .messages({
            'array.base': 'Card networks must be an array',
            'number.base': 'Card network ID must be a number',
          }),
        bin_range_ids: Joi.array()
          .items(Joi.number().integer().positive())
          .min(0)
          .optional()
          .messages({
            'array.base': 'BIN range IDs must be an array',
            'number.base': 'BIN range ID must be a number',
          }),
      }),
    )
    .custom((value, helpers) => {
      const { voucher_type, type } = helpers.state.ancestors[0];
      const effectiveType = voucher_type || type;

      if (effectiveType === 'BANK_OFFER') {
        if (!value || value.length === 0) {
          return helpers.error('any.required', {
            message: 'Bank offers are required when voucher type is BANK_OFFER',
          });
        }
      } else if (value && value.length > 0) {
        return helpers.error('any.custom', {
          message: 'Bank offers can only be provided when voucher type is BANK_OFFER',
        });
      }
      return value;
    })
    .optional()
    .allow(null)
    .messages({
      'array.base': 'Bank offers must be an array',
    }),
})
  .or('type', 'voucher_type')
  .messages({
    'object.missing': 'Either type or voucher type is required',
  })
  .options({ abortEarly: false });

export const updateVoucherPromotionBodySchema = createVoucherPromotionBodySchema
  .fork(Object.keys(createVoucherPromotionBodySchema.describe()['keys'] || {}), schema =>
    schema.optional(),
  )
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided to update the voucher promotion',
  })
  .options({ abortEarly: false });

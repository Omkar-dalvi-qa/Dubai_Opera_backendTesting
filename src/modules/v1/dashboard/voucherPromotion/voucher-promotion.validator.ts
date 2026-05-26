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

export const getEventScheduleOptionsQuerySchema = Joi.object({
  product_ids: Joi.alternatives()
    .try(
      Joi.array().items(Joi.number().integer().positive()).min(1),
      Joi.number().integer().positive(),
      Joi.string().trim().min(1),
    )
    .required()
    .messages({
      'any.required': 'product_ids is required',
    }),
});

export const validatePriceCardApplicabilityBodySchema = Joi.object({
  price_card_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Price card ID must be a number',
    'any.required': 'Price card ID is required',
  }),
  ticket_class_ids: Joi.array()
    .items(Joi.number().integer().positive())
    .min(1)
    .required()
    .messages({
      'array.min': 'At least one ticket class ID is required',
      'any.required': 'ticket_class_ids is required',
    }),
  ticket_type_ids: Joi.array().items(Joi.number().integer().positive()).default([]).messages({
    'array.base': 'ticket_type_ids must be an array',
  }),
}).options({ abortEarly: false });

export const voucherPromotionIdParamsSchema = Joi.object({
  id: Joi.number()
    .integer()
    .positive()
    .required()
    .messages({
      'number.base': 'Voucher promotion ID must be a number',
      'number.integer': 'Voucher promotion ID must be an integer',
      'number.positive': 'Voucher promotion ID must be a positive number',
      'any.required': 'Voucher promotion ID is required',
    }),
});

export const getValidVouchersForProductQuerySchema = Joi.object({
  // Comma-separated string of positive integers, e.g. "1,2,3".
  // Empty string or missing value -> [].
  // Also accepts a real array (e.g. ?sale_channel_ids=1&sale_channel_ids=2) for back-compat.
  sale_channel_ids: Joi.alternatives()
    .try(
      Joi.string().allow('').custom((value: string, helpers) => {
        if (value === '' || value == null) return [];
        const parts = String(value)
          .split(',')
          .map(s => s.trim())
          .filter(s => s !== '');
        const result: number[] = [];
        for (const part of parts) {
          const n = Number(part);
          if (!Number.isInteger(n) || n <= 0) {
            return helpers.error('any.invalid');
          }
          result.push(n);
        }
        return result;
      }, 'csv-positive-int-array'),
      Joi.array().items(Joi.number().integer().positive()),
    )
    .default([])
    .messages({
      'any.invalid':
        'sale_channel_ids must be a comma-separated list of positive integers (e.g. "1,2,3")',
      'array.base': 'sale_channel_ids must be an array or comma-separated string',
    }),
  ticket_class_id: Joi.number().integer().required().positive().messages({
    'number.base': 'ticket_class_id must be a number',
    'number.integer': 'ticket_class_id must be an integer',
    'number.positive': 'ticket_class_id must be a positive number',
    'any.required': 'ticket_class_id is required',
  }),
}).options({ abortEarly: false });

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
  sort: Joi.string()
    .valid(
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
    )
    .default('created_at:desc')
    .messages({
      'string.base': 'Sort must be a string',
    }),
  is_limited: Joi.boolean().default(false).messages({
    'boolean.base': 'Limited view must be true or false',
  }),
  voucher_status: Joi.string()
    .valid('DRAFT', 'ACTIVE', 'INACTIVE', 'SUSPENDED', 'EXPIRED')
    .allow(null, '')
    .optional()
    .messages({
      'string.base': 'Status must be a string',
      'any.only': 'Status must be one of: DRAFT, ACTIVE, INACTIVE, SUSPENDED, EXPIRED',
    }),
  voucher_type: Joi.string()
    .valid('AMOUNT', 'BXGY', 'BANK_OFFER')
    .allow(null, '')
    .optional()
    .messages({
      'string.base': 'Type must be a string',
      'any.only': 'Type must be one of: AMOUNT, BXGY, BANK_OFFER',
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
  price_card_id: nullableNumberSchema.optional(),
  sale_channel_id: nullableNumberSchema.optional(),
  sale_channel_type_id: nullableNumberSchema.optional(),
});

const usageLimitsSchema = Joi.object({
  max_redemptions: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'Max redemptions must be a number',
    'number.integer': 'Max redemptions must be an integer',
    'number.min': 'Max redemptions must be at least 0',
  }),
  max_transactions: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'Max transactions must be a number',
    'number.integer': 'Max transactions must be an integer',
    'number.min': 'Max transactions must be at least 0',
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
  min_tickets_per_redemption: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'Min tickets per redemption must be a number',
    'number.integer': 'Min tickets per redemption must be an integer',
    'number.min': 'Min tickets per redemption must be at least 0',
  }),
});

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
  sponsor_contribution: Joi.alternatives()
    .try(Joi.number(), Joi.string().allow(null, ''))
    .allow(null)
    .optional(),
  invoice_number: stringOrNull(100).optional(),
  remarks: stringOrNull(1000).optional(),
  terms_conditions: stringOrNull().optional(),
});

const notificationSettingsSchema = Joi.object({
  send_email: Joi.boolean().default(false).messages({
    'boolean.base': 'Send email must be true or false',
  }),
  send_sms: Joi.boolean().default(false).messages({
    'boolean.base': 'Send SMS must be true or false',
  }),
  email_template_id: Joi.string().allow(null, '').optional(),
  sms_template_id: Joi.string().allow(null, '').optional(),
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

const voucherTypeSchema = Joi.string()
  .valid(
    'AMOUNT',
    'BXGY',
    'BANK_OFFER',
    'FIXED_AMOUNT',
    'PERCENTAGE',
    'COMPLEMENTARY',
    'PROMOTIONAL',
    'CORPORATE',
    'SPONSORED',
    'GIFT_CARD',
  )
  .optional()
  .messages({
    'string.base': 'Voucher type must be a string',
  });

export const createVoucherPromotionBodySchema = Joi.object({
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
  business_unit_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Business unit ID must be a number',
  }),
  product_type: Joi.string()
    .valid('SINGLE', 'EVENT')
    .default('SINGLE')
    .optional()
    .messages({
      'any.only': 'Product type must be SINGLE or EVENT',
    }),
  product_ids: Joi.array()
    .items(Joi.number().integer().positive())
    .min(0)
    .optional()
    .default([])
    .messages({
      'array.base': 'Product IDs must be an array',
    }),
  is_price_card_based: Joi.boolean().default(false).optional().messages({
    'boolean.base': 'is_price_card_based must be true or false',
  }),
  voucher_status: Joi.string()
    .valid('DRAFT', 'ACTIVE', 'INACTIVE', 'SUSPENDED', 'EXPIRED')
    .default('DRAFT')
    .messages({
      'string.base': 'Voucher status must be a string',
      'any.only': 'Voucher status must be one of: DRAFT, ACTIVE, INACTIVE, SUSPENDED, EXPIRED',
    }),
  voucher_type: voucherTypeSchema,
  type: Joi.string().optional(),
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
        return value;
      }
      if (/^([0-1][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$/.test(value)) {
        return value;
      }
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
        return value;
      }
      if (/^([0-1][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$/.test(value)) {
        return value;
      }
      if (/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/.test(value)) {
        return `${value}:00`;
      }
      return helpers.error('string.pattern.base');
    })
    .optional()
    .messages({
      'string.pattern.base': 'End time must be in HH:mm:ss or HH:mm format',
    }),
  time_start: Joi.string().allow(null, '').optional(),
  time_end: Joi.string().allow(null, '').optional(),
  valid_days: Joi.array()
    .items(Joi.string().valid('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'))
    .min(0)
    .optional()
    .messages({
      'array.base': 'Valid days must be an array',
      'any.only': 'Valid days must contain only: MON, TUE, WED, THU, FRI, SAT, SUN',
    }),
  blackout_dates: Joi.array().items(Joi.string()).min(0).optional().messages({
    'array.base': 'Blackout dates must be an array',
  }),

  value_type: Joi.string()
    .valid('FIXED_AMOUNT', 'PERCENTAGE', 'COMPLEMENTARY', 'BXGY')
    .allow(null, '')
    .optional()
    .messages({
      'string.base': 'Value type must be a string',
      'any.only': 'Value type must be one of: FIXED_AMOUNT, PERCENTAGE',
    }),

  value: Joi.alternatives().try(Joi.number(), Joi.string().allow(null, '')).allow(null).optional(),
  discount_amount: Joi.number().min(0).precision(2).allow(null).optional(),
  min_transaction_amount: Joi.number().min(0).precision(2).allow(null).optional(),
  min_cart_items: Joi.number().integer().min(0).allow(null).optional(),
  percent: Joi.number().min(0).max(100).precision(2).allow(null).optional(),
  max_discount_amount: Joi.number().min(0).precision(2).allow(null).optional(),

  buy_quantity: Joi.number().integer().min(1).allow(null).optional(),
  get_quantity: Joi.number().integer().min(1).allow(null).optional(),
  bxgy_type: Joi.string()
    .valid('AMOUNT', 'QUANTITY', 'SAME_TYPE', 'SAME_CLASS', 'ANY', 'SPECIFIC')
    .allow(null, '')
    .optional(),

  applicability: Joi.array()
    .items(applicabilityRuleSchema)
    .min(0)
    .optional()
    .default([])
    .custom((value, helpers) => {
      const root = helpers.state.ancestors[0] as Record<string, unknown>;
      const isPcb = root['is_price_card_based'] === true;
      if (!isPcb) {
        return value;
      }
      if (!Array.isArray(value) || value.length === 0) {
        return helpers.error('any.custom', {
          message:
            'applicability must include at least one rule when is_price_card_based is true, and each rule must have price_card_id',
        });
      }
      for (let i = 0; i < value.length; i++) {
        const row = value[i] as Record<string, unknown>;
        const pid = row['price_card_id'];
        if (pid == null || pid === '') {
          return helpers.error('any.custom', {
            message: `price_card_id is required on each applicability rule when is_price_card_based is true (missing at index ${i})`,
          });
        }
      }
      return value;
    })
    .messages({
      'array.base': 'Applicability must be an array',
    }),

  usage_limits: usageLimitsSchema.required().messages({
    'any.required': 'Usage limits are required',
  }),

  schedule_usage: Joi.array()
    .items(
      Joi.object({
        product_id: Joi.number().integer().positive().required(),
        schedule_id: Joi.number().integer().positive().required(),
        max_redemptions: Joi.number().integer().min(0).allow(null).optional(),
      }),
    )
    .min(0)
    .optional()
    .default([]),

  sponsors: Joi.array().items(sponsorSchema).min(0).optional().messages({
    'array.base': 'Sponsors must be an array',
  }),

  notifications: notificationSettingsSchema.optional(),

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
          }),
        bin_range_ids: Joi.array()
          .items(Joi.number().integer().positive())
          .min(0)
          .optional()
          .messages({
            'array.base': 'BIN range IDs must be an array',
          }),
      }),
    )
    .custom((value, helpers) => {
      const root = helpers.state.ancestors[0] as Record<string, unknown>;
      const effectiveType = String(root['voucher_type'] || root['type'] || '').toUpperCase();
      if (effectiveType === 'BANK_OFFER') {
        if (!value || !Array.isArray(value) || value.length === 0) {
          return helpers.error('any.required', {
            message: 'Bank offers are required when voucher type is BANK_OFFER',
          });
        }
      } else if (value && Array.isArray(value) && value.length > 0) {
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
  .custom((value, helpers) => {
    const effectiveType = String(value?.voucher_type || value?.type || '').toUpperCase();
    if (effectiveType === 'BXGY') {
      const getQuantity = value?.get_quantity;
      if (getQuantity === null || getQuantity === undefined || getQuantity === '') {
        return helpers.error('any.custom', {
          message: 'get_quantity is required when voucher_type is BXGY',
        });
      }
    }
    return value;
  })
  .messages({
    'object.missing': 'Either type or voucher type is required',
    'any.custom': '{{#message}}',
  })
  .options({ abortEarly: false });

export const updateVoucherPromotionBodySchema = createVoucherPromotionBodySchema
  .fork(Object.keys(createVoucherPromotionBodySchema.describe()['keys'] || {}), schema =>
    schema.optional(),
  )
  .custom((value, helpers) => {
    const effectiveType = String(value?.voucher_type || value?.type || '').toUpperCase();
    if (effectiveType === 'BXGY') {
      const getQuantity = value?.get_quantity;
      if (getQuantity === null || getQuantity === undefined || getQuantity === '') {
        return helpers.error('any.custom', {
          message: 'get_quantity is required when voucher_type is BXGY',
        });
      }
    }
    return value;
  })
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided to update the voucher promotion',
    'any.custom': '{{#message}}',
  })
  .options({ abortEarly: false });

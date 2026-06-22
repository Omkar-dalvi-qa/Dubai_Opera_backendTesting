import Joi from 'joi';

const stringOrNull = (label: string, max?: number) => {
  let schema = Joi.string()
    .allow(null, '')
    .custom(value => {
      if (value === '') return null;
      return value;
    });

  if (max) {
    schema = schema.max(max).messages({
      'string.max': `${label} must not exceed ${max} characters`,
    });
  }

  return schema;
};

const productSalesTargetFields = {
  forecast_capacity: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'Forecast capacity must be a number',
    'number.integer': 'Forecast capacity must be an integer',
    'number.min': 'Forecast capacity must be 0 or greater',
  }),
  breakeven_capacity: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'Break-even capacity must be a number',
    'number.integer': 'Break-even capacity must be an integer',
    'number.min': 'Break-even capacity must be 0 or greater',
  }),
  forecast_amount: Joi.number().min(0).precision(2).allow(null).optional().messages({
    'number.base': 'Forecast amount must be a number',
    'number.min': 'Forecast amount must be 0 or greater',
    'number.precision': 'Forecast amount must have at most 2 decimal places',
  }),
  breakeven_amount: Joi.number().min(0).precision(2).allow(null).optional().messages({
    'number.base': 'Break-even amount must be a number',
    'number.min': 'Break-even amount must be 0 or greater',
    'number.precision': 'Break-even amount must have at most 2 decimal places',
  }),
};

export const productIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'Product ID must be a number',
    'number.integer': 'Product ID must be an integer',
    'number.positive': 'Product ID must be a positive number',
    'any.required': 'Product ID is required',
  }),
});

export const getDetPriceMapperQuerySchema = Joi.object({
  voucher_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Voucher ID must be a number',
    'number.integer': 'Voucher ID must be an integer',
    'number.positive': 'Voucher ID must be a positive number',
  }),
});

/** Voucher-only lookup (no product id): linked EVENT products for Applicability1. */
export const getDetPriceMapperVoucherQuerySchema = Joi.object({
  voucher_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Voucher ID must be a number',
    'number.integer': 'Voucher ID must be an integer',
    'number.positive': 'Voucher ID must be a positive number',
    'any.required': 'Voucher ID is required',
  }),
});

export const detSyncBodySchema = Joi.object({
  performance_code: Joi.string().trim().min(1).max(255).optional().messages({
    'string.base': 'Performance code must be a string',
    'string.min': 'Performance code cannot be empty',
    'string.max': 'Performance code must not exceed 255 characters',
  }),
}).optional();

export const detScheduleSyncBodySchema = Joi.object({
  schedule_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Schedule ID must be a number',
    'number.integer': 'Schedule ID must be an integer',
    'number.positive': 'Schedule ID must be a positive number',
    'any.required': 'Schedule ID is required',
  }),
  performance_code: Joi.string().trim().min(1).max(255).required().messages({
    'string.base': 'Performance code must be a string',
    'string.empty': 'Performance code is required',
    'any.required': 'Performance code is required',
  }),
}).required();

export const detDateTimeVerifyBodySchema = Joi.object({
  performance_code: Joi.string().trim().min(1).max(255).required().messages({
    'string.base': 'Performance code must be a string',
    'string.empty': 'Performance code is required',
    'any.required': 'Performance code is required',
  }),
  start_datetime: Joi.string().required().messages({
    'any.required': 'Start datetime is required',
    'date.base': 'Start datetime must be a valid datetime',
  }),
  end_datetime: Joi.string().required().messages({
    'any.required': 'End datetime is required',
    'date.base': 'End datetime must be a valid datetime',
  }),
}).required();

export const detPriceMapperUpdateBodySchema = Joi.object({
  product_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Product ID must be a number',
    'number.integer': 'Product ID must be an integer',
    'number.positive': 'Product ID must be a positive number',
    'any.required': 'Product ID is required',
  }),
  combined_performance_json: Joi.object().unknown(true).optional(),
  class_list: Joi.array()
    .items(
      Joi.object({
        ticket_class_id: Joi.number().integer().allow(null).optional(),
        det_ticket_class_id: Joi.number().integer().allow(null).optional(),
        ticket_class_name: Joi.string().trim().required(),
        class_label: Joi.string().trim().allow('', null).optional(),
        data: Joi.array()
          .items(
            Joi.object({
              name: Joi.string().trim().required(),
              display_det_section_code: Joi.string().trim().allow('', null).optional(),
              price: Joi.number().required(),
              code: Joi.string().trim().allow('').required(),
              date: Joi.string().allow('').required(),
              is_active: Joi.boolean().optional(),
              det_pricing: Joi.boolean().optional(),
              price_card_id: Joi.number().integer().allow(null).optional(),
              pricing_tag: Joi.string().valid('REGULAR', 'DISCOUNTED', 'COMPLIMENTRY').optional(),
              price_card_class_id: Joi.number().integer().allow(null).optional(),
              schedules: Joi.array().items(Joi.number().integer().positive()).required(),
              channels: Joi.array().items(Joi.number().integer().positive()).required(),
              vouchers: Joi.array().items(Joi.number().integer().positive()).required(),
              channel_distributors: Joi.object()
                .pattern(/^\d+$/, Joi.array().items(Joi.number().integer().positive()).default([]))
                .optional(),
            }).unknown(false),
          )
          .required(),
      }).unknown(false),
    )
    .required(),
})
  .prefs({
    stripUnknown: {
      objects: true,
      // arrays: true,
    },
  })
  .unknown(false)
  .required();

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkProductQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'Product IDs must be a comma-separated string',
    'any.required': 'At least one product ID is required',
  }),
});

export const getAllProductsQuerySchema = Joi.object({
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
      'id:asc',
      'id:desc',
      'name:asc',
      'name:desc',
      'sku:asc',
      'sku:desc',
      'created_at:asc',
      'created_at:desc',
      'updated_at:asc',
      'updated_at:desc',
      'schedule:asc',
      'schedule:desc',
    )
    .default('created_at')
    .messages({
      'string.base': 'Sort must be a string',
      'any.only': 'Sort must be one of: id, name, sku, created_at, updated_at, schedule',
    }),
  product_type: Joi.string()
    .valid('SINGLE', 'BUNDLE', 'COURSE', 'PRIVATE_SESSION', 'EVENT', 'CASH_CARD')
    .allow(null, '')
    .optional()
    .messages({
      'string.base': 'Product type must be a string',
      'any.only':
        'Product type must be one of: SINGLE, BUNDLE, COURSE, PRIVATE_SESSION, EVENT, CASH_CARD',
    }),
  status: Joi.string()
    .valid(
      'DRAFT',
      'PUBLISHED',
      'ARCHIVED',
      'PRIVATE',
      'OPEN_TO_SALE',
      'SALE_OPENING_SOON',
      'OPEN_TO_REGISTER',
    )
    .allow(null, '')
    .optional()
    .messages({
      'string.base': 'Status must be a string',
      'any.only':
        'Status must be one of: DRAFT, PUBLISHED, ARCHIVED, PRIVATE, OPEN_TO_SALE, SALE_OPENING_SOON, OPEN_TO_REGISTER',
    }),
  event_timing: Joi.string()
    .valid('UPCOMING_EVENT_ASC', 'UPCOMING_EVENT_DESC', 'PAST_EVENT_COMPLETED')
    .allow(null, '')
    .optional()
    .messages({
      'string.base': 'Event timing must be a string',
      'any.only':
        'Event timing must be one of: UPCOMING_EVENT_ASC, UPCOMING_EVENT_DESC, PAST_EVENT_COMPLETED',
    }),
}).options({ abortEarly: false });

export const getProductsByDistributionChannelQuerySchema = Joi.object({
  business_unit_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Business unit ID must be a number',
    'number.integer': 'Business unit ID must be an integer',
    'number.positive': 'Business unit ID must be a positive number',
    'any.required': 'business_unit_id is required',
  }),
  product_type: Joi.string()
    .valid('SINGLE', 'BUNDLE', 'COURSE', 'PRIVATE_SESSION', 'EVENT', 'CASH_CARD')
    .optional()
    .messages({
      'string.base': 'Product type must be a string',
      'any.only':
        'Product type must be one of: SINGLE, BUNDLE, COURSE, PRIVATE_SESSION, EVENT, CASH_CARD',
    }),
  status: Joi.string()
    .valid(
      'DRAFT',
      'PUBLISHED',
      'ARCHIVED',
      'PRIVATE',
      'OPEN_TO_SALE',
      'SALE_OPENING_SOON',
      'OPEN_TO_REGISTER',
    )
    .optional()
    .messages({
      'string.base': 'Status must be a string',
      'any.only':
        'Status must be one of: DRAFT, PUBLISHED, ARCHIVED, PRIVATE, OPEN_TO_SALE, SALE_OPENING_SOON, OPEN_TO_REGISTER',
    }),
}).options({ abortEarly: false });

const bundleItemSchema = Joi.object({
  product_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Product ID must be a number',
    'number.integer': 'Product ID must be an integer',
    'number.positive': 'Product ID must be a positive number',
  }),
  quantity: Joi.number().integer().min(1).optional().messages({
    'number.base': 'Quantity must be a number',
    'number.integer': 'Quantity must be an integer',
    'number.min': 'Quantity must be at least 1',
  }),
  isMandatory: Joi.boolean().optional(),
  discountType: Joi.string().valid('NONE', 'PERCENT', 'FIXED').optional(),
  discountValue: Joi.number().min(0).precision(2).optional(),
});

const productPriceSchema = Joi.object({
  sale_channel_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Sale channel ID must be a number',
    'number.integer': 'Sale channel ID must be an integer',
    'number.positive': 'Sale channel ID must be a positive number',
    'any.required': 'Sale channel ID is required',
  }),
  price_card_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Price card ID must be a number',
    'number.integer': 'Price card ID must be an integer',
    'number.positive': 'Price card ID must be a positive number',
    'any.required': 'Price card ID is required',
  }),
  is_active: Joi.boolean().required().messages({
    'boolean.base': 'Active status must be true or false',
    'any.required': 'Active status is required',
  }),
});

const productImageSchema = Joi.object({
  imageUrl: Joi.string().required().messages({
    'string.base': 'Image URL must be a string',
    'any.required': 'Image URL is required',
  }),
  imageSetId: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Image set ID must be a number',
    'number.integer': 'Image set ID must be an integer',
    'number.positive': 'Image set ID must be a positive number',
  }),
  isPrimary: Joi.boolean().optional().messages({
    'boolean.base': 'Primary image must be true or false',
  }),
  sortOrder: Joi.number().integer().min(0).optional().messages({
    'number.base': 'Sort order must be a number',
    'number.integer': 'Sort order must be an integer',
    'number.min': 'Sort order must be at least 0',
  }),
}).options({ allowUnknown: false });

const courseSessionSchema = Joi.object({
  id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Session ID must be a number',
    'number.integer': 'Session ID must be an integer',
    'number.positive': 'Session ID must be a positive number',
  }),
  time_slots: Joi.number().integer().positive().optional().messages({
    'number.base': 'Time slot must be a number',
    'number.integer': 'Time slot must be an integer',
    'number.positive': 'Time slot must be a positive number',
  }),
  attributes: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Attribute ID must be a number',
    'number.integer': 'Attribute ID must be an integer',
    'number.positive': 'Attribute ID must be a positive number',
  }),
  instructors: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Instructor ID must be a number',
    'number.integer': 'Instructor ID must be an integer',
    'number.positive': 'Instructor ID must be a positive number',
  }),
  use_dates: Joi.boolean().optional().messages({
    'boolean.base': 'Use dates must be true or false',
  }),
  dates: Joi.array()
    .items(
      Joi.alternatives().try(Joi.string().isoDate(), Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/)),
    )
    .min(0)
    .optional()
    .messages({
      'array.base': 'Dates must be an array',
      'string.isoDate': 'Each date must be a valid date string',
      'string.pattern.base': 'Each date must be in YYYY-MM-DD format',
    }),
  days_of_week: Joi.array()
    .items(Joi.string().valid('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'))
    .min(0)
    .max(7)
    .optional()
    .messages({
      'array.base': 'Days of week must be an array',
      'string.base': 'Each day must be a string',
      'any.only': 'Each day must be one of: MON, TUE, WED, THU, FRI, SAT, SUN',
      'array.max': 'Days of week cannot have more than 7 days',
    }),
  excluded_dates: Joi.array()
    .items(
      Joi.alternatives().try(Joi.string().isoDate(), Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/)),
    )
    .min(0)
    .optional()
    .messages({
      'array.base': 'Excluded dates must be an array',
      'string.isoDate': 'Each excluded date must be a valid date string',
      'string.pattern.base': 'Each excluded date must be in YYYY-MM-DD format',
    }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
}).options({ allowUnknown: false });

const privateSessionConfigSchema = Joi.object({
  id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Config ID must be a number',
    'number.integer': 'Config ID must be an integer',
    'number.positive': 'Config ID must be a positive number',
  }),
  product_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Product ID must be a number',
    'number.integer': 'Product ID must be an integer',
    'number.positive': 'Product ID must be a positive number',
  }),
  price_card_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Price card ID must be a number',
    'number.integer': 'Price card ID must be an integer',
    'number.positive': 'Price card ID must be a positive number',
    'any.required': 'Price card ID is required',
  }),
  pricing_type: Joi.string().valid('PER_MINUTE', 'PER_HOUR', 'FIXED').required().messages({
    'string.base': 'Pricing type must be a string',
    'any.only': 'Pricing type must be one of: PER_MINUTE, PER_HOUR, FIXED',
    'any.required': 'Pricing type is required',
  }),
  min_duration: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'Minimum duration must be a number',
    'number.integer': 'Minimum duration must be an integer',
    'number.min': 'Minimum duration must be at least 0',
  }),
  max_duration: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'Maximum duration must be a number',
    'number.integer': 'Maximum duration must be an integer',
    'number.min': 'Maximum duration must be at least 0',
  }),
  min_enrollment: Joi.number().integer().min(1).required().messages({
    'number.base': 'Minimum enrollment must be a number',
    'number.integer': 'Minimum enrollment must be an integer',
    'number.min': 'Minimum enrollment must be at least 1',
    'any.required': 'Minimum enrollment is required',
  }),
  max_enrollment: Joi.number().integer().min(1).required().messages({
    'number.base': 'Maximum enrollment must be a number',
    'number.integer': 'Maximum enrollment must be an integer',
    'number.min': 'Maximum enrollment must be at least 1',
    'any.required': 'Maximum enrollment is required',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
  instructor_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Instructor ID must be a number',
    'number.integer': 'Instructor ID must be an integer',
    'number.positive': 'Instructor ID must be a positive number',
  }),
  attribute_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Attribute ID must be a number',
    'number.integer': 'Attribute ID must be an integer',
    'number.positive': 'Attribute ID must be a positive number',
  }),
}).options({ allowUnknown: false });

const cashCardConfigSchema = Joi.object({
  id: Joi.number().integer().positive().optional(),
  cash_card_id: Joi.number().integer().positive().allow(null).optional(),
  validity_days: Joi.number().integer().min(1).allow(null).optional(),
  terms_and_conditions: stringOrNull("Terms and Conditions", 50000).optional(),
  max_cards_per_transaction: Joi.number().integer().min(1).allow(null).optional(),
}).options({ allowUnknown: false });

const eventConfigSchema = Joi.object({
  id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Event config ID must be a number',
    'number.integer': 'Event config ID must be an integer',
    'number.positive': 'Event config ID must be a positive number',
  }),
  name: stringOrNull("Name", 500).optional(),
  description: stringOrNull("Description", 5000).optional(),
  start_datetime: Joi.alternatives()
    .try(Joi.date(), Joi.string().isoDate(), Joi.string())
    .required()
    .messages({
      'any.required': 'Start datetime is required',
      'date.base': 'Start datetime must be a valid datetime',
    }),
  end_datetime: Joi.alternatives()
    .try(Joi.date(), Joi.string().isoDate(), Joi.string())
    .required()
    .messages({
      'any.required': 'End datetime is required',
      'date.base': 'End datetime must be a valid datetime',
    }),
  det_performance_code: stringOrNull("DET Performance Code", 255).optional(),
  det_datetime_verification_status: Joi.boolean().optional().messages({
    'boolean.base': 'DET datetime verification status must be true or false',
  }),
  price_card_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Price card ID must be a number',
    'number.integer': 'Price card ID must be an integer',
    'number.positive': 'Price card ID must be a positive number',
  }),
  screen_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Screen ID must be a number',
  }),
  layout_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Layout ID must be a number',
  }),
  is_seat_booking_enabled: Joi.boolean().optional().messages({
    'boolean.base': 'Seat booking enabled must be true or false',
  }),
  registration_start_date: Joi.date().allow(null).optional().messages({
    'date.base': 'Registration start must be a valid date',
  }),
  registration_end_date: Joi.date().allow(null).optional().messages({
    'date.base': 'Registration end must be a valid date',
  }),
  pos_sales_cutoff_datetime: Joi.alternatives()
    .try(Joi.date(), Joi.string().isoDate(), Joi.string())
    .allow(null)
    .optional()
    .messages({
      'date.base': 'POS sales cutoff must be a valid datetime',
    }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
  schedule_sale_channel_overrides: Joi.array()
    .items(
      Joi.object({
        sale_channel_id: Joi.number().integer().positive().required(),
        distributor_ids: Joi.array()
          .items(Joi.number().integer().positive())
          .optional()
          .default([]),
      }),
    )
    .optional()
    .allow(null),
})
  .custom((value, helpers) => {
    const start = value.start_datetime ? new Date(value.start_datetime) : null;
    const end = value.end_datetime ? new Date(value.end_datetime) : null;
    if (
      start &&
      end &&
      !Number.isNaN(start.getTime()) &&
      !Number.isNaN(end.getTime()) &&
      end <= start
    ) {
      return helpers.error('any.custom', {
        message: 'End datetime must be after start datetime',
      });
    }
    return value;
  })
  .messages({
    'any.custom': '{{#message}}',
  })
  .options({ allowUnknown: false });

const eventCastAndCrewItemSchema = Joi.object({
  id: Joi.number().integer().positive().optional(),
  cast_and_crew_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Cast and crew ID must be a number',
    'any.required': 'Cast and crew ID is required',
  }),
  stage_name: stringOrNull("Stage Name", 500).optional(),
  sort_order: Joi.number().integer().min(0).optional(),
  is_active: Joi.boolean().optional(),
}).options({ allowUnknown: false });

const eventTimelineItemSchema = Joi.object({
  id: Joi.number().integer().positive().optional(),
  title: Joi.string().min(1).max(500).required().messages({
    'string.min': 'Timeline title is required',
    'any.required': 'Timeline title is required',
  }),
  description: stringOrNull("Description", 2000).optional(),
  duration: Joi.number().integer().min(0).optional(),
  sort_order: Joi.number().integer().min(0).optional(),
  is_active: Joi.boolean().optional(),
}).options({ allowUnknown: false });

const eventGalleryItemSchema = Joi.object({
  id: Joi.number().integer().positive().optional(),
  image_url: Joi.string().min(1).max(2000).required().messages({
    'string.min': 'Gallery image URL is required',
    'any.required': 'Gallery image URL is required',
  }),
  sort_order: Joi.number().integer().min(0).optional(),
  is_active: Joi.boolean().optional(),
}).options({ allowUnknown: false });

const productTranslationItemSchema = Joi.object({
  id: Joi.number().integer().positive().optional(),
  language_id: Joi.number().integer().positive().required().messages({
    'number.base': 'language_id must be a number',
    'any.required': 'language_id is required for each product translation',
  }),
  name: Joi.string().max(255).allow('', null).optional(),
  description: stringOrNull("Description", 5000).optional(),
  short_description: stringOrNull("Short Description", 500).optional(),
  event_terms_and_conditions: stringOrNull("Event Terms and Conditions", 50000).optional(),
  event_dress_code_description: stringOrNull("Event Dress Code Description", 50000).optional(),
  event_timeline_heading: stringOrNull("Event Timeline Heading", 500).optional(),
  event_timeline_subheading: stringOrNull("Event Timeline Subheading", 500).optional(),
  event_timeline_programme: stringOrNull("Event Timeline Programme", 50000).optional(),
  event_cast_and_crew_description: stringOrNull("Event Cast and Crew Description", 50000).optional(),
  event_thumbnail_url: stringOrNull("Event Thumbnail URL", 2000).optional(),
  event_media_url: stringOrNull("Event Media URL", 2000).optional(),
  event_seo_title: stringOrNull("Event SEO Title", 500).optional(),
  event_seo_description: stringOrNull("Event SEO Description", 50000).optional(),
  event_seo_keywords: Joi.array().items(Joi.string()).min(0).optional().messages({
    'array.base': 'Translation SEO keywords must be an array',
    'string.base': 'Each translation SEO keyword must be a string',
  }),
  event_seo_image_url: stringOrNull("Event SEO Image URL", 2000).optional(),
  event_seo_image_alt_text: stringOrNull("Event SEO Image Alt Text", 500).optional(),
}).options({ allowUnknown: false });

// const accessRuleSchema = Joi.object({
//   rule_type: Joi.string()
//     .valid('FIXED_DATE', 'DATE_RANGE', 'RELATIVE_DAYS', 'TIME_RANGE', 'USAGE_LIMIT')
//     .required(),
//   priority: Joi.number().integer().min(0).optional(),
//   is_blocking_rule: Joi.boolean().optional(),
//   is_stackable_rule: Joi.boolean().optional(),
//   valid_from: Joi.string().isoDate().optional(),
//   valid_to: Joi.string().isoDate().optional(),
//   valid_days_from_issue: Joi.number().integer().min(0).optional(),
//   time_slot_range_id: Joi.number().integer().positive().optional(),
//   max_daily_usage: Joi.number().integer().min(0).optional(),
//   max_hourly_usage: Joi.number().integer().min(0).optional(),
//   max_total_usage: Joi.number().integer().min(0).optional(),
//   date_overrides: Joi.array()
//     .items(
//       Joi.object({
//         date: Joi.string().isoDate().required(),
//         max_daily_uses_override: Joi.number().integer().min(0).optional(),
//         is_blocked: Joi.boolean().optional(),
//       }),
//     )
//     .optional(),
// });

// const productCapacitySchema = Joi.object({
//   ticket_class_id: Joi.string().uuid().required().messages({
//     'string.guid': 'ticket_class_id must be a valid UUID',
//     'any.required': 'ticket_class_id is required',
//   }),
//   capacity: Joi.number().integer().min(0).required(),
//   is_active: Joi.boolean().optional(),
// });

export const createProductBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).required().messages({
    'any.required': 'Event name is required',
    'string.min': 'Event name must be at least 1 character',
  }),
  description: stringOrNull("Description", 5000).optional(),
  shortDescription: stringOrNull("Short Description", 500).optional(),

  base_price_card_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Base price card ID must be a number',
  }),
  is_tax_inclusive: Joi.boolean().default(true),
  enable_courier: Joi.boolean().default(false),
  product_type: Joi.string()
    .valid('SINGLE', 'BUNDLE', 'COURSE', 'PRIVATE_SESSION', 'EVENT', 'CASH_CARD')
    .optional(),

  status: Joi.string()
    .valid(
      'DRAFT',
      'PUBLISHED',
      'ARCHIVED',
      'PRIVATE',
      'OPEN_TO_SALE',
      'SALE_OPENING_SOON',
      'OPEN_TO_REGISTER',
    )
    .default('DRAFT'),
  draft_password: Joi.string().trim().max(128).allow(null, '').optional().messages({
    'string.max': 'Draft password must not exceed 128 characters',
  }),
  // Backward compatible: previously accepted string URLs; now supports structured product images
  images: Joi.array()
    .items(Joi.alternatives().try(Joi.string().allow(''), productImageSchema))
    .min(0)
    .optional(),
  category_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Category ID must be a number',
  }),
  addons: Joi.array().items(Joi.number().integer().positive()).min(0).optional(),
  addon_schedule_stocks: Joi.array()
    .items(
      Joi.object({
        addon_id: Joi.number().integer().positive().required(),
        schedule_stocks: Joi.array()
          .items(
            Joi.object({
              schedule_id: Joi.number().integer().positive().required(),
              stock: Joi.number().integer().min(0).required(),
              is_active: Joi.boolean().optional(),
            }),
          )
          .default([]),
      }),
    )
    .optional(),
  event_addon_sorts: Joi.array()
    .items(
      Joi.object({
        addon_id: Joi.number().integer().positive().required(),
        sort_order: Joi.number().integer().min(0).required(),
      }),
    )
    .optional(),
  attributes: Joi.array().items(Joi.number().integer().positive()).min(0).optional(),
  bundle_items: Joi.array().items(bundleItemSchema).min(0).optional(),
  product_prices: Joi.array().items(productPriceSchema).min(0).optional(),
  distribution_channel: Joi.array()
    .items(
      Joi.object({
        business_unit_id: Joi.number().integer().positive().required().messages({
          'number.base': 'Business unit ID must be a number',
        }),
        location_id: Joi.number().integer().positive().allow(null).optional().messages({
          'number.base': 'Location ID must be a number',
        }),
        sub_location_id: Joi.number().integer().positive().allow(null).optional().messages({
          'number.base': 'Sub location ID must be a number',
        }),
      }),
    )
    .min(0)
    .optional(),
  // access_rules: Joi.array().items(accessRuleSchema).min(0).optional(),
  // product_capacity: Joi.array().items(productCapacitySchema).min(0).optional(),
  product_time_slots: Joi.array().items(Joi.number().integer().positive()).min(0).optional(),
  instructors: Joi.array().items(Joi.number().integer().positive()).min(0).optional().messages({
    'number.base': 'Instructor ID must be a number',
    'number.integer': 'Instructor ID must be an integer',
    'number.positive': 'Instructor ID must be a positive number',
    'any.required': 'Instructor ID is required',
  }),
  business_unit_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Business unit ID must be a number',
  }),
  location_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Location ID must be a number',
  }),
  sub_location_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Sub location ID must be a number',
  }),
  // COURSE-specific fields (only when product_type is COURSE)
  thumbnail_url: stringOrNull("Thumbnail URL", 2000).optional().messages({
    'string.uri': 'Thumbnail URL must be a valid URL',
  }),
  min_age: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'Minimum age must be a number',
    'number.integer': 'Minimum age must be an integer',
    'number.min': 'Minimum age must be 0 or greater',
  }),
  max_age: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'Maximum age must be a number',
    'number.integer': 'Maximum age must be an integer',
    'number.min': 'Maximum age must be 0 or greater',
  }),
  skill_level: Joi.string()
    .valid('BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'ALL')
    .optional()
    .messages({
      'string.base': 'Skill level must be a string',
      'any.only': 'Skill level must be one of: BEGINNER, INTERMEDIATE, ADVANCED, ALL',
    }),
  prerequisites: Joi.array().items(Joi.string()).optional().messages({
    'array.base': 'Prerequisites must be an array',
    'string.base': 'Each prerequisite must be a string',
  }),
  format: Joi.string().valid('ONLINE', 'IN_PERSON').optional().messages({
    'string.base': 'Format must be a string',
    'any.only': 'Format must be one of: ONLINE, IN_PERSON',
  }),
  learning_objectives: Joi.array().items(Joi.string()).optional().messages({
    'array.base': 'Learning objectives must be an array',
    'string.base': 'Each learning objective must be a string',
  }),
  materials_included: Joi.array().items(Joi.string()).optional().messages({
    'array.base': 'Materials included must be an array',
    'string.base': 'Each material must be a string',
  }),
  materials_required: Joi.array().items(Joi.string()).optional().messages({
    'array.base': 'Materials required must be an array',
    'string.base': 'Each material must be a string',
  }),
  is_featured: Joi.boolean().default(false).optional().messages({
    'boolean.base': 'Featured must be true or false',
  }),
  accessibility_notes: stringOrNull("Accessibility Notes").optional(),
  // Course session fields (only when product_type is COURSE)
  is_virtual: Joi.boolean().default(false).optional().messages({
    'boolean.base': 'Virtual must be true or false',
  }),
  meeting_link: stringOrNull("Meeting Link", 2000).uri().optional().messages({
    'string.uri': 'Meeting link must be a valid URL',
  }),
  meeting_platform: stringOrNull("Meeting Platform").optional(),
  max_capacity: Joi.number().integer().min(1).allow(null).optional().messages({
    'number.base': 'Maximum capacity must be a number',
    'number.integer': 'Maximum capacity must be an integer',
    'number.min': 'Maximum capacity must be at least 1',
  }),
  instructor_notes: stringOrNull("Instructor Notes").optional(),
  participant_notes: stringOrNull("Participant Notes").optional(),
  start_date: Joi.date().allow(null).optional().messages({
    'date.base': 'Start date must be a valid date',
  }),
  end_date: Joi.date().allow(null).optional().messages({
    'date.base': 'End date must be a valid date',
  }),
  registration_start: Joi.date().allow(null).optional().messages({
    'date.base': 'Registration start must be a valid date',
  }),
  registration_end: Joi.date().allow(null).optional().messages({
    'date.base': 'Registration end must be a valid date',
  }),
  course_type: Joi.string().valid('FIXED', 'FLEXIBLE').optional().messages({
    'string.base': 'Course type must be a string',
    'any.only': 'Course type must be one of: FIXED, FLEXIBLE',
  }),
  total_days: Joi.number().integer().min(1).allow(null).optional().messages({
    'number.base': 'Total days must be a number',
    'number.integer': 'Total days must be an integer',
    'number.min': 'Total days must be at least 1',
  }),
  days_of_week: Joi.array()
    .items(Joi.string().valid('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'))
    .min(0)
    .max(7)
    .optional()
    .messages({
      'array.base': 'Days of week must be an array',
      'string.base': 'Each day must be a string',
      'any.only': 'Each day must be one of: MON, TUE, WED, THU, FRI, SAT, SUN',
      'array.max': 'Days of week cannot have more than 7 days',
    }),
  // Course modules (only when product_type is COURSE)
  course_modules: Joi.array()
    .items(
      Joi.object({
        title: Joi.string().required().messages({
          'string.base': 'Module title must be a string',
          'any.required': 'Module title is required',
        }),
        description: stringOrNull("Description", 5000).optional(),
        content: stringOrNull("Content").optional(),
        module_number: Joi.number().integer().min(1).required().messages({
          'number.base': 'Module number must be a number',
          'number.integer': 'Module number must be an integer',
          'number.min': 'Module number must be at least 1',
          'any.required': 'Module number is required',
        }),
        learning_objectives: Joi.array().items(Joi.string()).optional().messages({
          'array.base': 'Learning objectives must be an array',
          'string.base': 'Each learning objective must be a string',
        }),
        resources: Joi.array().items(Joi.string()).optional().messages({
          'array.base': 'Resources must be an array',
          'string.base': 'Each resource must be a string',
        }),
        sort_order: Joi.number().integer().min(0).allow(null).optional().messages({
          'number.base': 'Sort order must be a number',
          'number.integer': 'Sort order must be an integer',
          'number.min': 'Sort order must be 0 or greater',
        }),
        is_active: Joi.boolean().default(true).optional().messages({
          'boolean.base': 'Active status must be true or false',
        }),
      }),
    )
    .optional(),
  // Course sessions (only when product_type is COURSE)
  course_sessions: Joi.array().items(courseSessionSchema).min(0).optional().messages({
    'array.base': 'Course sessions must be an array',
  }),
  // Course pricing (only when product_type is COURSE)
  course_pricing: Joi.array()
    .items(
      Joi.object({
        id: Joi.number().integer().positive().optional().messages({
          'number.base': 'Pricing ID must be a number',
          'number.integer': 'Pricing ID must be an integer',
          'number.positive': 'Pricing ID must be a positive number',
        }),
        days_per_week: Joi.number().integer().min(1).max(7).allow(null).optional().messages({
          'number.base': 'Days per week must be a number',
          'number.integer': 'Days per week must be an integer',
          'number.min': 'Days per week must be at least 1',
          'number.max': 'Days per week cannot exceed 7',
        }),
        session_count: Joi.number().integer().min(1).allow(null).optional().messages({
          'number.base': 'Session count must be a number',
          'number.integer': 'Session count must be an integer',
          'number.min': 'Session count must be at least 1',
        }),
        pricing_type: Joi.string()
          .valid('WEEKLY', 'SESSION_BASED')
          .allow(null)
          .optional()
          .messages({
            'any.only': 'Pricing type must be either WEEKLY or SESSION_BASED',
          }),
        price_card_id: Joi.number().integer().positive().required().messages({
          'number.base': 'Price card ID must be a number',
          'number.integer': 'Price card ID must be an integer',
          'number.positive': 'Price card ID must be a positive number',
          'any.required': 'Price card ID is required',
        }),
        is_active: Joi.boolean().optional().messages({
          'boolean.base': 'Active status must be true or false',
        }),
      }).custom((value, helpers) => {
        const pricingType =
          value.pricing_type ||
          (value.session_count && !value.days_per_week
            ? 'SESSION_BASED'
            : value.days_per_week
              ? 'WEEKLY'
              : null);

        if (pricingType === 'SESSION_BASED') {
          if (value.days_per_week !== null && value.days_per_week !== undefined) {
            return helpers.error('any.custom', {
              message: 'For SESSION_BASED pricing, days per week must be null',
            });
          }
        } else if (pricingType === 'WEEKLY' || value.days_per_week) {
          if (!value.days_per_week || value.days_per_week < 1 || value.days_per_week > 7) {
            return helpers.error('any.custom', {
              message: 'For WEEKLY pricing, days per week must be between 1 and 7',
            });
          }
        }

        return value;
      }),
    )
    .min(0)
    .optional()
    .allow(null)
    .messages({
      'array.base': 'Course pricing must be an array',
      'array.min': 'Course pricing must have at least 0 items',
    }),
  // Run private sessions (toggle for any product/course)
  private_sessions: Joi.boolean().optional().messages({
    'boolean.base': 'Private sessions must be true or false',
  }),
  // Private session configs (when private_sessions is true)
  private_session_configs: Joi.array()
    .items(privateSessionConfigSchema)
    .min(0)
    .optional()
    .allow(null)
    .messages({
      'array.base': 'Private session configs must be an array',
      'array.min': 'Private session configs must have at least 0 items',
    }),
  cash_card_config: cashCardConfigSchema.allow(null).optional(),
  is_grouping: Joi.boolean().optional().messages({
    'boolean.base': 'Grouping must be true or false',
  }),
  event_series_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Event series ID must be a number',
  }),
  event_organisers: Joi.array()
    .items(
      Joi.object({
        id: Joi.number().integer().positive().optional(),
        organiser_id: Joi.number().integer().positive().required(),
      }),
    )
    .min(0)
    .optional()
    .allow(null)
    .messages({
      'array.base': 'Event organisers must be an array',
    }),
  event_presenters: Joi.array()
    .items(
      Joi.object({
        id: Joi.number().integer().positive().optional(),
        presenter_id: Joi.number().integer().positive().required(),
      }),
    )
    .min(0)
    .optional()
    .allow(null)
    .messages({
      'array.base': 'Event presenters must be an array',
    }),
  event_default_duration: Joi.number()
    .integer()
    .min(0)
    .max(100000)
    .allow(null)
    .optional()
    .messages({
      'number.base': 'Event default duration must be a number',
      'number.integer': 'Event default duration must be an integer',
      'number.min': 'Event default duration must be at least 0',
      'number.max': 'Event default duration is too large',
    }),
  screen_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Default screen ID must be a number',
  }),
  default_layout_id: Joi.number()
    .integer()
    .positive()
    .allow(null)
    .optional()
    .messages({
      'number.base': 'Default layout ID must be a number',
    }),
  event_configs: Joi.array().items(eventConfigSchema).min(0).optional().allow(null).messages({
    'array.base': 'Event configs must be an array',
  }),
  event_season_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Event season ID must be a number',
  }),
  ...productSalesTargetFields,
  event_terms_and_conditions: stringOrNull("Event Terms and Conditions", 50000).optional(),
  event_dress_code_description: stringOrNull("Event Dress Code Description", 50000).optional(),
  event_dress_code_image_url: stringOrNull("Event Dress Code Image URL", 2000).optional(),
  event_timeline_heading: stringOrNull("Event Timeline Heading", 500).optional(),
  event_timeline_subheading: stringOrNull("Event Timeline Subheading", 500).optional(),
  event_timeline_programme: stringOrNull("Event Timeline Programme", 50000).optional(),
  event_cast_and_crew_description: stringOrNull("Event Cast and Crew Description", 50000).optional(),
  event_thumbnail_url: stringOrNull("Event Thumbnail URL", 2000).optional(),
  event_media_url: stringOrNull("Event Media URL", 2000).optional(),
  event_tags: stringOrNull("Event Tags", 2000).optional(),
  event_seo_title: stringOrNull("Event SEO Title", 500).optional(),
  event_seo_description: stringOrNull("Event SEO Description", 50000).optional(),
  event_seo_keywords: Joi.array().items(Joi.string()).min(0).optional().messages({
    'array.base': 'Event SEO keywords must be an array',
    'string.base': 'Each event SEO keyword must be a string',
  }),
  event_seo_image_url: stringOrNull("Event SEO Image URL", 2000).optional(),
  event_seo_image_alt_text: stringOrNull("Event SEO Image Alt Text", 500).optional(),
  event_cast_and_crew: Joi.array()
    .items(eventCastAndCrewItemSchema)
    .min(0)
    .optional()
    .allow(null)
    .messages({ 'array.base': 'Event cast and crew must be an array' }),
  event_timeline: Joi.array()
    .items(eventTimelineItemSchema)
    .min(0)
    .optional()
    .allow(null)
    .messages({ 'array.base': 'Event timeline must be an array' }),
  event_gallery: Joi.array()
    .items(eventGalleryItemSchema)
    .min(0)
    .optional()
    .allow(null)
    .messages({ 'array.base': 'Event gallery must be an array' }),
  product_translations: Joi.array()
    .items(productTranslationItemSchema)
    .min(0)
    .optional()
    .allow(null)
    .messages({ 'array.base': 'product_translations must be an array' }),
  isCopyMode: Joi.boolean().optional(),
})
  .custom((value, helpers) => {
    if (value.product_type === 'EVENT') {
      value.base_price_card_id = null;
      if (!Array.isArray(value.product_prices)) {
        value.product_prices = [];
      }
    }
    if (value.product_type === 'COURSE') {
      const errors: string[] = [];
      if (!value.skill_level) {
        errors.push('Skill level is required when product type is COURSE');
      } else if (!['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'ALL'].includes(value.skill_level)) {
        errors.push('Skill level must be one of: BEGINNER, INTERMEDIATE, ADVANCED, ALL');
      }
      if (!value.format) {
        errors.push('Format is required when product type is COURSE');
      } else if (!['ONLINE', 'IN_PERSON'].includes(value.format)) {
        errors.push('Format must be one of: ONLINE, IN_PERSON');
      }
      if (!value.course_type) {
        errors.push('Course type is required when product type is COURSE');
      } else if (!['FIXED', 'FLEXIBLE'].includes(value.course_type)) {
        errors.push('Course type must be one of: FIXED, FLEXIBLE');
      } else {
        // Validate based on course_type
        if (value.course_type === 'FIXED') {
          if (!value.start_date) {
            errors.push('Start date is required when course type is FIXED');
          }
          if (!value.end_date) {
            errors.push('End date is required when course type is FIXED');
          }
          if (!value.registration_start) {
            errors.push('Registration start is required when course type is FIXED');
          }
          if (!value.registration_end) {
            errors.push('Registration end is required when course type is FIXED');
          }
          // Validate date order for FIXED courses
          if (
            value.start_date &&
            value.end_date &&
            value.registration_start &&
            value.registration_end
          ) {
            const startDate = new Date(value.start_date);
            const endDate = new Date(value.end_date);
            const regStart = new Date(value.registration_start);
            const regEnd = new Date(value.registration_end);

            if (regStart >= startDate) {
              errors.push('Registration start must be before start date');
            }
            if (startDate >= endDate) {
              errors.push('Start date must be before end date');
            }
            if (regEnd >= endDate) {
              errors.push('Registration end must be before end date');
            }
            if (regStart >= regEnd) {
              errors.push('Registration start must be before registration end');
            }
          }
        } else if (value.course_type === 'FLEXIBLE') {
          if (!value.total_days || value.total_days < 1) {
            errors.push(
              'Total days is required and must be at least 1 when course type is FLEXIBLE',
            );
          }
          if (!value.registration_start) {
            errors.push('Registration start is required when course type is FLEXIBLE');
          }
          // registration_end is optional for FLEXIBLE courses
          if (value.registration_start && value.registration_end) {
            const regStart = new Date(value.registration_start);
            const regEnd = new Date(value.registration_end);
            if (regStart >= regEnd) {
              errors.push('Registration start must be before registration end');
            }
          }
        }
      }
      if (errors.length > 0) {
        return helpers.error('any.custom', { message: errors.join(', ') });
      }
    }
    const dp = value.draft_password;
    if (dp != null && String(dp).trim() !== '' && String(dp).trim() !== '****') {
      const st = value.status || 'DRAFT';
      if (st !== 'DRAFT') {
        return helpers.error('any.custom', {
          message: 'Draft password can only be set when status is Draft',
        });
      }
    }
    return value;
  })
  .options({ abortEarly: false });

export const updateProductBodySchema = Joi.object({
  name: Joi.string().trim().min(1).max(255).required().messages({
    'any.required': 'Event name is required',
    'string.empty': 'Event name is required',
    'string.min': 'Event name must be at least 1 character',
  }),
  description: stringOrNull("Description").optional(),
  shortDescription: stringOrNull("Short Description", 500).optional(),
  base_price_card_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Base price card ID must be a number',
  }),
  is_tax_inclusive: Joi.boolean().optional(),
  enable_courier: Joi.boolean().optional(),
  product_type: Joi.string()
    .valid('SINGLE', 'BUNDLE', 'COURSE', 'PRIVATE_SESSION', 'EVENT', 'CASH_CARD')
    .optional()
    .messages({
      'any.only':
        'Product type must be one of: SINGLE, BUNDLE, COURSE, PRIVATE_SESSION, EVENT, CASH_CARD',
    }),
  status: Joi.string()
    .valid(
      'DRAFT',
      'PUBLISHED',
      'ARCHIVED',
      'PRIVATE',
      'OPEN_TO_SALE',
      'SALE_OPENING_SOON',
      'OPEN_TO_REGISTER',
    )
    .optional(),
  private_sessions: Joi.boolean().optional().messages({
    'boolean.base': 'Private sessions must be true or false',
  }),
  draft_password: Joi.string().trim().max(128).allow(null, '').optional().messages({
    'string.max': 'Draft password must not exceed 128 characters',
  }),
  // Backward compatible: previously accepted string URLs; now supports structured product images
  images: Joi.array()
    .items(Joi.alternatives().try(Joi.string().allow(''), productImageSchema))
    .min(0)
    .optional(),
  category_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Category ID must be a number',
  }),
  addons: Joi.array().items(Joi.number().integer().positive()).min(0).optional(),
  addon_schedule_stocks: Joi.array()
    .items(
      Joi.object({
        addon_id: Joi.number().integer().positive().required(),
        schedule_stocks: Joi.array()
          .items(
            Joi.object({
              schedule_id: Joi.number().integer().positive().required(),
              stock: Joi.number().integer().min(0).required(),
              is_active: Joi.boolean().optional(),
            }),
          )
          .default([]),
      }),
    )
    .optional(),
  event_addon_sorts: Joi.array()
    .items(
      Joi.object({
        addon_id: Joi.number().integer().positive().required(),
        sort_order: Joi.number().integer().min(0).required(),
      }),
    )
    .optional(),
  attributes: Joi.array().items(Joi.number().integer().positive()).min(0).optional(),
  bundle_items: Joi.array().items(bundleItemSchema).min(0).optional(),
  product_prices: Joi.array().items(productPriceSchema).min(0).optional(),
  distribution_channel: Joi.array()
    .items(
      Joi.object({
        business_unit_id: Joi.number().integer().positive().required().messages({
          'number.base': 'Business unit ID must be a number',
        }),
        location_id: Joi.number().integer().positive().allow(null).optional().messages({
          'number.base': 'Location ID must be a number',
        }),
        sub_location_id: Joi.number().integer().positive().allow(null).optional().messages({
          'number.base': 'Sub location ID must be a number',
        }),
      }),
    )
    .min(0)
    .optional(),
  // access_rules: Joi.array().items(accessRuleSchema).min(0).optional(),
  // product_capacity: Joi.array().items(productCapacitySchema).min(0).optional(),
  product_time_slots: Joi.array().items(Joi.number().integer().positive()).min(0).optional(),
  instructors: Joi.array().items(Joi.number().integer().positive()).min(0).optional().messages({
    'number.base': 'Instructor ID must be a number',
    'number.integer': 'Instructor ID must be an integer',
    'number.positive': 'Instructor ID must be a positive number',
    'any.required': 'Instructor ID is required',
  }),
  business_unit_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Business unit ID must be a number',
  }),
  location_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Location ID must be a number',
  }),
  sub_location_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Sub location ID must be a number',
  }),
  // COURSE-specific fields (only when product_type is COURSE)
  thumbnail_url: stringOrNull("Thumbnail URL").optional().messages({
    'string.uri': 'Thumbnail URL must be a valid URL',
  }),
  min_age: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'Minimum age must be a number',
    'number.integer': 'Minimum age must be an integer',
    'number.min': 'Minimum age must be 0 or greater',
  }),
  max_age: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'Maximum age must be a number',
    'number.integer': 'Maximum age must be an integer',
    'number.min': 'Maximum age must be 0 or greater',
  }),
  skill_level: Joi.string()
    .valid('BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'ALL')
    .optional()
    .messages({
      'string.base': 'Skill level must be a string',
      'any.only': 'Skill level must be one of: BEGINNER, INTERMEDIATE, ADVANCED, ALL',
    }),
  prerequisites: Joi.array().items(Joi.string()).optional().messages({
    'array.base': 'Prerequisites must be an array',
    'string.base': 'Each prerequisite must be a string',
  }),
  format: Joi.string().valid('ONLINE', 'IN_PERSON').optional().messages({
    'string.base': 'Format must be a string',
    'any.only': 'Format must be one of: ONLINE, IN_PERSON',
  }),
  learning_objectives: Joi.array().items(Joi.string()).optional().messages({
    'array.base': 'Learning objectives must be an array',
    'string.base': 'Each learning objective must be a string',
  }),
  materials_included: Joi.array().items(Joi.string()).optional().messages({
    'array.base': 'Materials included must be an array',
    'string.base': 'Each material must be a string',
  }),
  materials_required: Joi.array().items(Joi.string()).optional().messages({
    'array.base': 'Materials required must be an array',
    'string.base': 'Each material must be a string',
  }),
  is_featured: Joi.boolean().optional().messages({
    'boolean.base': 'Featured must be true or false',
  }),
  accessibility_notes: stringOrNull("Accessibility Notes").optional(),
  // Course session fields (only when product_type is COURSE)
  is_virtual: Joi.boolean().optional().messages({
    'boolean.base': 'Virtual must be true or false',
  }),
  meeting_link: stringOrNull("Meeting Link").uri().optional().messages({
    'string.uri': 'Meeting link must be a valid URL',
  }),
  meeting_platform: stringOrNull("Meeting Platform").optional(),
  max_capacity: Joi.number().integer().min(1).allow(null).optional().messages({
    'number.base': 'Maximum capacity must be a number',
    'number.integer': 'Maximum capacity must be an integer',
    'number.min': 'Maximum capacity must be at least 1',
  }),
  instructor_notes: stringOrNull("Instructor Notes").optional(),
  participant_notes: stringOrNull("Participant Notes").optional(),
  start_date: Joi.date().allow(null).optional().messages({
    'date.base': 'Start date must be a valid date',
  }),
  end_date: Joi.date().allow(null).optional().messages({
    'date.base': 'End date must be a valid date',
  }),
  registration_start: Joi.date().allow(null).optional().messages({
    'date.base': 'Registration start must be a valid date',
  }),
  registration_end: Joi.date().allow(null).optional().messages({
    'date.base': 'Registration end must be a valid date',
  }),
  course_type: Joi.string().valid('FIXED', 'FLEXIBLE').optional().messages({
    'string.base': 'Course type must be a string',
    'any.only': 'Course type must be one of: FIXED, FLEXIBLE',
  }),
  total_days: Joi.number().integer().min(1).allow(null).optional().messages({
    'number.base': 'Total days must be a number',
    'number.integer': 'Total days must be an integer',
    'number.min': 'Total days must be at least 1',
  }),
  days_of_week: Joi.array()
    .items(Joi.string().valid('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'))
    .min(0)
    .max(7)
    .optional()
    .messages({
      'array.base': 'Days of week must be an array',
      'string.base': 'Each day must be a string',
      'any.only': 'Each day must be one of: MON, TUE, WED, THU, FRI, SAT, SUN',
      'array.max': 'Days of week cannot have more than 7 days',
    }),
  // Course modules (only when product_type is COURSE)
  course_modules: Joi.array()
    .items(
      Joi.object({
        id: Joi.number().integer().positive().optional().messages({
          'number.base': 'Module ID must be a number',
          'number.integer': 'Module ID must be an integer',
          'number.positive': 'Module ID must be a positive number',
        }),
        title: Joi.string().optional().messages({
          'string.base': 'Module title must be a string',
        }),
        description: stringOrNull("Description").optional(),
        content: stringOrNull("Content").optional(),
        module_number: Joi.number().integer().min(1).optional().messages({
          'number.base': 'Module number must be a number',
          'number.integer': 'Module number must be an integer',
          'number.min': 'Module number must be at least 1',
        }),
        learning_objectives: Joi.array().items(Joi.string()).optional().messages({
          'array.base': 'Learning objectives must be an array',
          'string.base': 'Each learning objective must be a string',
        }),
        resources: Joi.array().items(Joi.string()).optional().messages({
          'array.base': 'Resources must be an array',
          'string.base': 'Each resource must be a string',
        }),
        sort_order: Joi.number().integer().min(0).allow(null).optional().messages({
          'number.base': 'Sort order must be a number',
          'number.integer': 'Sort order must be an integer',
          'number.min': 'Sort order must be 0 or greater',
        }),
        is_active: Joi.boolean().optional().messages({
          'boolean.base': 'Active status must be true or false',
        }),
      }),
    )
    .optional(),
  // Course sessions (only when product_type is COURSE)
  course_sessions: Joi.array().items(courseSessionSchema).min(0).optional().messages({
    'array.base': 'Course sessions must be an array',
  }),
  // Course pricing (only when product_type is COURSE)
  course_pricing: Joi.array()
    .items(
      Joi.object({
        id: Joi.number().integer().positive().optional().messages({
          'number.base': 'Pricing ID must be a number',
          'number.integer': 'Pricing ID must be an integer',
          'number.positive': 'Pricing ID must be a positive number',
        }),
        days_per_week: Joi.number().integer().min(1).max(7).allow(null).optional().messages({
          'number.base': 'Days per week must be a number',
          'number.integer': 'Days per week must be an integer',
          'number.min': 'Days per week must be at least 1',
          'number.max': 'Days per week cannot exceed 7',
        }),
        session_count: Joi.number().integer().min(1).allow(null).optional().messages({
          'number.base': 'Session count must be a number',
          'number.integer': 'Session count must be an integer',
          'number.min': 'Session count must be at least 1',
        }),
        pricing_type: Joi.string()
          .valid('WEEKLY', 'SESSION_BASED')
          .allow(null)
          .optional()
          .messages({
            'any.only': 'Pricing type must be either WEEKLY or SESSION_BASED',
          }),
        price_card_id: Joi.number().integer().positive().required().messages({
          'number.base': 'Price card ID must be a number',
          'number.integer': 'Price card ID must be an integer',
          'number.positive': 'Price card ID must be a positive number',
          'any.required': 'Price card ID is required',
        }),
        is_active: Joi.boolean().optional().messages({
          'boolean.base': 'Active status must be true or false',
        }),
      }).custom((value, helpers) => {
        const pricingType =
          value.pricing_type ||
          (value.session_count && !value.days_per_week
            ? 'SESSION_BASED'
            : value.days_per_week
              ? 'WEEKLY'
              : null);

        if (pricingType === 'SESSION_BASED') {
          if (value.days_per_week !== null && value.days_per_week !== undefined) {
            return helpers.error('any.custom', {
              message: 'For SESSION_BASED pricing, days per week must be null',
            });
          }
        } else if (pricingType === 'WEEKLY' || value.days_per_week) {
          if (!value.days_per_week || value.days_per_week < 1 || value.days_per_week > 7) {
            return helpers.error('any.custom', {
              message: 'For WEEKLY pricing, days per week must be between 1 and 7',
            });
          }
        }

        return value;
      }),
    )
    .min(0)
    .optional()
    .allow(null)
    .messages({
      'array.base': 'Course pricing must be an array',
      'array.min': 'Course pricing must have at least 0 items',
    }),
  // PRIVATE_SESSION-specific fields (only when product_type is PRIVATE_SESSION)
  private_session_configs: Joi.array()
    .items(privateSessionConfigSchema)
    .min(0)
    .optional()
    .allow(null)
    .messages({
      'array.base': 'Private session configs must be an array',
      'array.min': 'Private session configs must have at least 0 items',
    }),
  cash_card_config: cashCardConfigSchema.allow(null).optional(),
  is_grouping: Joi.boolean().optional().messages({
    'boolean.base': 'Grouping must be true or false',
  }),
  event_series_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Event series ID must be a number',
  }),
  event_organisers: Joi.array()
    .items(
      Joi.object({
        id: Joi.number().integer().positive().optional(),
        organiser_id: Joi.number().integer().positive().required(),
      }),
    )
    .min(0)
    .optional()
    .allow(null)
    .messages({
      'array.base': 'Event organisers must be an array',
    }),
  event_presenters: Joi.array()
    .items(
      Joi.object({
        id: Joi.number().integer().positive().optional(),
        presenter_id: Joi.number().integer().positive().required(),
      }),
    )
    .min(0)
    .optional()
    .allow(null)
    .messages({
      'array.base': 'Event presenters must be an array',
    }),
  event_default_duration: Joi.number()
    .integer()
    .min(0)
    .max(100000)
    .allow(null)
    .optional()
    .messages({
      'number.base': 'Event default duration must be a number',
      'number.integer': 'Event default duration must be an integer',
      'number.min': 'Event default duration must be at least 0',
      'number.max': 'Event default duration is too large',
    }),
  screen_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Default screen ID must be a number',
  }),
  default_layout_id: Joi.number()
    .integer()
    .positive()
    .allow(null)
    .optional()
    .messages({
      'number.base': 'Default layout ID must be a number',
    }),
  event_season_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Event season ID must be a number',
  }),
  ...productSalesTargetFields,
  event_configs: Joi.array().items(eventConfigSchema).min(0).optional().allow(null).messages({
    'array.base': 'Event configs must be an array',
  }),
  event_terms_and_conditions: stringOrNull("Event Terms and Conditions", 50000).optional(),
  event_dress_code_description: stringOrNull("Event Dress Code Description", 50000).optional(),
  event_dress_code_image_url: stringOrNull("Event Dress Code Image URL", 2000).optional(),
  event_timeline_heading: stringOrNull("Event Timeline Heading", 500).optional(),
  event_timeline_subheading: stringOrNull("Event Timeline Subheading", 500).optional(),
  event_timeline_programme: stringOrNull("Event Timeline Programme", 50000).optional(),
  event_cast_and_crew_description: stringOrNull("Event Cast and Crew Description", 50000).optional(),
  event_thumbnail_url: stringOrNull("Event Thumbnail URL", 2000).optional(),
  event_media_url: stringOrNull("Event Media URL", 2000).optional(),
  event_tags: stringOrNull("Event Tags", 2000).optional(),
  event_seo_title: stringOrNull("Event SEO Title", 500).optional(),
  event_seo_description: stringOrNull("Event SEO Description", 50000).optional(),
  event_seo_keywords: Joi.array().items(Joi.string()).min(0).optional().messages({
    'array.base': 'Event SEO keywords must be an array',
    'string.base': 'Each event SEO keyword must be a string',
  }),
  event_seo_image_url: stringOrNull("Event SEO Image URL", 2000).optional(),
  event_seo_image_alt_text: stringOrNull("Event SEO Image Alt Text", 500).optional(),
  event_cast_and_crew: Joi.array()
    .items(eventCastAndCrewItemSchema)
    .min(0)
    .optional()
    .allow(null)
    .messages({ 'array.base': 'Event cast and crew must be an array' }),
  event_timeline: Joi.array()
    .items(eventTimelineItemSchema)
    .min(0)
    .optional()
    .allow(null)
    .messages({ 'array.base': 'Event timeline must be an array' }),
  event_gallery: Joi.array()
    .items(eventGalleryItemSchema)
    .min(0)
    .optional()
    .allow(null)
    .messages({ 'array.base': 'Event gallery must be an array' }),
  product_translations: Joi.array()
    .items(productTranslationItemSchema)
    .min(0)
    .optional()
    .allow(null)
    .messages({ 'array.base': 'product_translations must be an array' }),
  isCopyMode: Joi.boolean().optional(),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided to update the product',
  })
  .custom(value => {
    if (value.product_type === 'EVENT') {
      return {
        ...value,
        base_price_card_id: null,
        product_prices: Array.isArray(value.product_prices) ? value.product_prices : [],
      };
    }
    return value;
  })
  .options({ abortEarly: false });

export const getAllTimeSlotRangesParamsSchema = Joi.object({
  business_unit_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Business unit ID must be a number',
    'any.required': 'Business unit ID is required',
  }),
  location_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Location ID must be a number',
  }),
  sub_location_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Sub location ID must be a number',
  }),
  isCopyMode: Joi.boolean().optional(),
}).options({ abortEarly: false });

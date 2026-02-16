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

export const productIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'id must be a number',
    'number.integer': 'id must be an integer',
    'number.positive': 'id must be positive',
    'any.required': 'id is required',
  }),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkProductQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'ids must be a string',
    'any.required': 'ids query parameter is required',
  }),
});

export const getAllProductsQuerySchema = Joi.object({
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
  sort: Joi.string()
    .valid(
      'id:asc', 'id:desc',
      'name:asc', 'name:desc',
      'sku:asc', 'sku:desc',
      'created_at:asc', 'created_at:desc',
      'updated_at:asc', 'updated_at:desc',
    )
    .default('created_at')
    .messages({
      'string.base': 'sortBy must be a string',
      'any.only': 'sortBy must be one of: id, name, sku, created_at, updated_at',
    }),
  product_type: Joi.string().valid('SINGLE', 'BUNDLE', 'COURSE', 'PRIVATE_SESSION').allow(null, '').optional().messages({
      'string.base': 'product_type must be a string',
      'any.only': 'product_type must be one of: SINGLE, BUNDLE, COURSE, PRIVATE_SESSION',
    }),
  status: Joi.string().valid('DRAFT', 'PUBLISHED', 'ARCHIVED').allow(null, '').optional().messages({
    'string.base': 'status must be a string',
    'any.only': 'status must be one of: DRAFT, PUBLISHED, ARCHIVED',
  }),
}).options({ abortEarly: false });

const bundleItemSchema = Joi.object({
  product_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'product_id must be a number',
    'number.integer': 'product_id must be an integer',
    'number.positive': 'product_id must be positive',
  }),
  quantity: Joi.number().integer().min(1).optional().messages({
    'number.base': 'quantity must be a number',
    'number.integer': 'quantity must be an integer',
    'number.min': 'quantity must be at least 1',
  }),
  isMandatory: Joi.boolean().optional(),
  discountType: Joi.string().valid('NONE', 'PERCENT', 'FIXED').optional(),
  discountValue: Joi.number().min(0).precision(2).optional(),
});

const productPriceSchema = Joi.object({
  sale_channel_id: Joi.number().integer().positive().required().messages({
    'number.base': 'sale_channel_id must be a number',
    'number.integer': 'sale_channel_id must be an integer',
    'number.positive': 'sale_channel_id must be positive',
    'any.required': 'sale_channel_id is required',
  }),
  price_card_id: Joi.number().integer().positive().required().messages({
    'number.base': 'price_card_id must be a number',
    'number.integer': 'price_card_id must be an integer',
    'number.positive': 'price_card_id must be positive',
    'any.required': 'price_card_id is required',
  }),
  is_active: Joi.boolean().required().messages({
    'boolean.base': 'is_active must be a boolean',
    'any.required': 'is_active is required',
  }),
});

const productImageSchema = Joi.object({
  imageUrl: Joi.string().required().messages({
    'string.base': 'imageUrl must be a string',
    'any.required': 'imageUrl is required',
  }),
  imageSetId: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'imageSetId must be a number',
    'number.integer': 'imageSetId must be an integer',
    'number.positive': 'imageSetId must be positive',
  }),
  isPrimary: Joi.boolean().optional().messages({
    'boolean.base': 'isPrimary must be a boolean',
  }),
  sortOrder: Joi.number().integer().min(0).optional().messages({
    'number.base': 'sortOrder must be a number',
    'number.integer': 'sortOrder must be an integer',
    'number.min': 'sortOrder must be at least 0',
  }),
}).options({ allowUnknown: false });

const courseSessionSchema = Joi.object({
  id: Joi.number().integer().positive().optional().messages({
    'number.base': 'session id must be a number',
    'number.integer': 'session id must be an integer',
    'number.positive': 'session id must be positive',
  }),
  time_slots: Joi.number().integer().positive().optional().messages({
    'number.base': 'time_slots must be a number',
    'number.integer': 'time_slots must be an integer',
    'number.positive': 'time_slots must be positive',
  }),
  attributes: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'attributes must be a number',
    'number.integer': 'attributes must be an integer',
    'number.positive': 'attributes must be positive',
  }),
  instructors: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'instructors must be a number',
    'number.integer': 'instructors must be an integer',
    'number.positive': 'instructors must be positive',
  }),
  use_dates: Joi.boolean().optional().messages({
    'boolean.base': 'use_dates must be a boolean',
  }),
  dates: Joi.array()
    .items(
      Joi.alternatives().try(
        Joi.string().isoDate(),
        Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/)
      )
    )
    .min(0)
    .optional()
    .messages({
      'array.base': 'dates must be an array',
      'string.isoDate': 'each date must be a valid date string',
      'string.pattern.base': 'each date must be in YYYY-MM-DD format',
    }),
  days_of_week: Joi.array()
    .items(Joi.string().valid('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'))
    .min(0)
    .max(7)
    .optional()
    .messages({
      'array.base': 'days_of_week must be an array',
      'string.base': 'each day must be a string',
      'any.only': 'each day must be one of: MON, TUE, WED, THU, FRI, SAT, SUN',
      'array.max': 'days_of_week cannot have more than 7 days',
    }),
  excluded_dates: Joi.array()
    .items(
      Joi.alternatives().try(
        Joi.string().isoDate(),
        Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/)
      )
    )
    .min(0)
    .optional()
    .messages({
      'array.base': 'excluded_dates must be an array',
      'string.isoDate': 'each excluded date must be a valid date string',
      'string.pattern.base': 'each excluded date must be in YYYY-MM-DD format',
    }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
}).options({ allowUnknown: false });

const privateSessionConfigSchema = Joi.object({
  id: Joi.number().integer().positive().optional().messages({
    'number.base': 'config id must be a number',
    'number.integer': 'config id must be an integer',
    'number.positive': 'config id must be positive',
  }),
  product_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'product_id must be a number',
    'number.integer': 'product_id must be an integer',
    'number.positive': 'product_id must be positive',
  }),
  price_card_id: Joi.number().integer().positive().required().messages({
    'number.base': 'price_card_id must be a number',
    'number.integer': 'price_card_id must be an integer',
    'number.positive': 'price_card_id must be positive',
    'any.required': 'price_card_id is required',
  }),
  pricing_type: Joi.string().valid('PER_MINUTE', 'PER_HOUR', 'FIXED').required().messages({
    'string.base': 'pricing_type must be a string',
    'any.only': 'pricing_type must be one of: PER_MINUTE, PER_HOUR, FIXED',
    'any.required': 'pricing_type is required',
  }),
  min_duration: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'min_duration must be a number',
    'number.integer': 'min_duration must be an integer',
    'number.min': 'min_duration must be at least 0',
  }),
  max_duration: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'max_duration must be a number',
    'number.integer': 'max_duration must be an integer',
    'number.min': 'max_duration must be at least 0',
  }),
  min_enrollment: Joi.number().integer().min(1).required().messages({
    'number.base': 'min_enrollment must be a number',
    'number.integer': 'min_enrollment must be an integer',
    'number.min': 'min_enrollment must be at least 1',
    'any.required': 'min_enrollment is required',
  }),
  max_enrollment: Joi.number().integer().min(1).required().messages({
    'number.base': 'max_enrollment must be a number',
    'number.integer': 'max_enrollment must be an integer',
    'number.min': 'max_enrollment must be at least 1',
    'any.required': 'max_enrollment is required',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  instructor_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'instructor_id must be a number',
    'number.integer': 'instructor_id must be an integer',
    'number.positive': 'instructor_id must be positive',
  }),
  attribute_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'attribute_id must be a number',
    'number.integer': 'attribute_id must be an integer',
    'number.positive': 'attribute_id must be positive',
  }),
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
    'any.required': 'name is required',
    'string.min': 'name must be at least 1 character long',
  }),
  description: stringOrNull(1000).optional(),
  shortDescription: stringOrNull(500).optional(),

  base_price_card_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'base_price_card_id must be a number',
  }),
  is_tax_inclusive: Joi.boolean().default(true),
  product_type: Joi.string().valid('SINGLE', 'BUNDLE', 'COURSE', 'PRIVATE_SESSION').optional(),

  status: Joi.string().valid('DRAFT', 'PUBLISHED', 'ARCHIVED').default('DRAFT'),
  // Backward compatible: previously accepted string URLs; now supports structured product images
  images: Joi.array()
    .items(Joi.alternatives().try(Joi.string().allow(''), productImageSchema))
    .min(0)
    .optional(),
  category_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'category_id must be a number',
  }),
  addons: Joi.array().items(Joi.number().integer().positive()).min(0).optional(),
  attributes: Joi.array().items(Joi.number().integer().positive()).min(0).optional(),
  bundle_items: Joi.array().items(bundleItemSchema).min(0).optional(),
  product_prices: Joi.array().items(productPriceSchema).min(0).optional(),
  distribution_channel: Joi.array()
    .items(
      Joi.object({
        business_unit_id: Joi.number().integer().positive().required().messages({
          'number.base': 'business_unit_id must be a number',
        }),
        location_id: Joi.number().integer().positive().allow(null).optional().messages({
          'number.base': 'location_id must be a number',
        }),
        sub_location_id: Joi.number().integer().positive().allow(null).optional().messages({
          'number.base': 'sub_location_id must be a number',
        }),
      }),
    )
    .min(0)
    .optional(),
  // access_rules: Joi.array().items(accessRuleSchema).min(0).optional(),
  // product_capacity: Joi.array().items(productCapacitySchema).min(0).optional(),
  product_time_slots: Joi.array().items(Joi.number().integer().positive()).min(0).optional(),
  instructors: Joi.array().items(Joi.number().integer().positive()).min(0).optional().messages({
    'number.base': 'instructor_id must be a number',
    'number.integer': 'instructor_id must be an integer',
    'number.positive': 'instructor_id must be positive',
    'any.required': 'instructor_id is required',
  }),
  business_unit_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'business_unit_id must be a number',
  }),
  location_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'location_id must be a number',
  }),
  sub_location_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'sub_location_id must be a number',
  }),
  // COURSE-specific fields (only when product_type is COURSE)
  thumbnail_url: stringOrNull().optional().messages({
    'string.uri': 'thumbnail_url must be a valid URL',
  }),
  min_age: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'min_age must be a number',
    'number.integer': 'min_age must be an integer',
    'number.min': 'min_age must be 0 or greater',
  }),
  max_age: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'max_age must be a number',
    'number.integer': 'max_age must be an integer',
    'number.min': 'max_age must be 0 or greater',
  }),
  skill_level: Joi.string()
    .valid('BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'ALL')
    .optional()
    .messages({
      'string.base': 'skill_level must be a string',
      'any.only': 'skill_level must be one of: BEGINNER, INTERMEDIATE, ADVANCED, ALL',
    }),
  prerequisites: Joi.array().items(Joi.string()).optional().messages({
    'array.base': 'prerequisites must be an array',
    'string.base': 'each prerequisite must be a string',
  }),
  format: Joi.string().valid('ONLINE', 'IN_PERSON').optional().messages({
    'string.base': 'format must be a string',
    'any.only': 'format must be one of: ONLINE, IN_PERSON',
  }),
  learning_objectives: Joi.array().items(Joi.string()).optional().messages({
    'array.base': 'learning_objectives must be an array',
    'string.base': 'each learning objective must be a string',
  }),
  materials_included: Joi.array().items(Joi.string()).optional().messages({
    'array.base': 'materials_included must be an array',
    'string.base': 'each material must be a string',
  }),
  materials_required: Joi.array().items(Joi.string()).optional().messages({
    'array.base': 'materials_required must be an array',
    'string.base': 'each material must be a string',
  }),
  is_featured: Joi.boolean().default(false).optional().messages({
    'boolean.base': 'is_featured must be a boolean',
  }),
  accessibility_notes: stringOrNull().optional(),
  // Course session fields (only when product_type is COURSE)
  is_virtual: Joi.boolean().default(false).optional().messages({
    'boolean.base': 'is_virtual must be a boolean',
  }),
  meeting_link: stringOrNull().uri().optional().messages({
    'string.uri': 'meeting_link must be a valid URL',
  }),
  meeting_platform: stringOrNull().optional(),
  max_capacity: Joi.number().integer().min(1).allow(null).optional().messages({
    'number.base': 'max_capacity must be a number',
    'number.integer': 'max_capacity must be an integer',
    'number.min': 'max_capacity must be at least 1',
  }),
  instructor_notes: stringOrNull().optional(),
  participant_notes: stringOrNull().optional(),
  start_date: Joi.date().allow(null).optional().messages({
    'date.base': 'start_date must be a valid date',
  }),
  end_date: Joi.date().allow(null).optional().messages({
    'date.base': 'end_date must be a valid date',
  }),
  registration_start: Joi.date().allow(null).optional().messages({
    'date.base': 'registration_start must be a valid date',
  }),
  registration_end: Joi.date().allow(null).optional().messages({
    'date.base': 'registration_end must be a valid date',
  }),
  course_type: Joi.string().valid('FIXED', 'FLEXIBLE').optional().messages({
    'string.base': 'course_type must be a string',
    'any.only': 'course_type must be one of: FIXED, FLEXIBLE',
  }),
  total_days: Joi.number().integer().min(1).allow(null).optional().messages({
    'number.base': 'total_days must be a number',
    'number.integer': 'total_days must be an integer',
    'number.min': 'total_days must be at least 1',
  }),
  days_of_week: Joi.array()
    .items(Joi.string().valid('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'))
    .min(0)
    .max(7)
    .optional()
    .messages({
      'array.base': 'days_of_week must be an array',
      'string.base': 'each day must be a string',
      'any.only': 'each day must be one of: MON, TUE, WED, THU, FRI, SAT, SUN',
      'array.max': 'days_of_week cannot have more than 7 days',
    }),
  // Course modules (only when product_type is COURSE)
  course_modules: Joi.array()
    .items(
      Joi.object({
        title: Joi.string().required().messages({
          'string.base': 'module title must be a string',
          'any.required': 'module title is required',
        }),
        description: stringOrNull().optional(),
        content: stringOrNull().optional(),
        module_number: Joi.number().integer().min(1).required().messages({
          'number.base': 'module_number must be a number',
          'number.integer': 'module_number must be an integer',
          'number.min': 'module_number must be at least 1',
          'any.required': 'module_number is required',
        }),
        learning_objectives: Joi.array().items(Joi.string()).optional().messages({
          'array.base': 'learning_objectives must be an array',
          'string.base': 'each learning objective must be a string',
        }),
        resources: Joi.array().items(Joi.string()).optional().messages({
          'array.base': 'resources must be an array',
          'string.base': 'each resource must be a string',
        }),
        sort_order: Joi.number().integer().min(0).allow(null).optional().messages({
          'number.base': 'sort_order must be a number',
          'number.integer': 'sort_order must be an integer',
          'number.min': 'sort_order must be 0 or greater',
        }),
        is_active: Joi.boolean().default(true).optional().messages({
          'boolean.base': 'is_active must be a boolean',
        }),
      }),
    )
    .optional(),
  // Course sessions (only when product_type is COURSE)
  course_sessions: Joi.array().items(courseSessionSchema).min(0).optional().messages({
    'array.base': 'course_sessions must be an array',
  }),
  // Course pricing (only when product_type is COURSE)
  course_pricing: Joi.array()
    .items(
      Joi.object({
        id: Joi.number().integer().positive().optional().messages({
          'number.base': 'id must be a number',
          'number.integer': 'id must be an integer',
          'number.positive': 'id must be positive',
        }),
        days_per_week: Joi.number().integer().min(1).max(7).allow(null).optional().messages({
          'number.base': 'days_per_week must be a number',
          'number.integer': 'days_per_week must be an integer',
          'number.min': 'days_per_week must be at least 1',
          'number.max': 'days_per_week cannot exceed 7',
        }),
        session_count: Joi.number().integer().min(1).allow(null).optional().messages({
          'number.base': 'session_count must be a number',
          'number.integer': 'session_count must be an integer',
          'number.min': 'session_count must be at least 1',
        }),
        pricing_type: Joi.string().valid('WEEKLY', 'SESSION_BASED').allow(null).optional().messages({
          'any.only': 'pricing_type must be either WEEKLY or SESSION_BASED',
        }),
        price_card_id: Joi.number().integer().positive().required().messages({
          'number.base': 'price_card_id must be a number',
          'number.integer': 'price_card_id must be an integer',
          'number.positive': 'price_card_id must be positive',
          'any.required': 'price_card_id is required',
        }),
        is_active: Joi.boolean().optional().messages({
          'boolean.base': 'is_active must be a boolean',
        }),
      }).custom((value, helpers) => {
        const pricingType = value.pricing_type || (value.session_count && !value.days_per_week ? 'SESSION_BASED' : value.days_per_week ? 'WEEKLY' : null);
        
        if (pricingType === 'SESSION_BASED') {
          if (value.days_per_week !== null && value.days_per_week !== undefined) {
            return helpers.error('any.custom', {
              message: 'For SESSION_BASED pricing, days_per_week must be null',
            });
          }
        } else if (pricingType === 'WEEKLY' || value.days_per_week) {
          if (!value.days_per_week || value.days_per_week < 1 || value.days_per_week > 7) {
            return helpers.error('any.custom', {
              message: 'For WEEKLY pricing, days_per_week must be between 1 and 7',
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
      'array.base': 'course_pricing must be an array',
      'array.min': 'course_pricing must have at least 0 items',
    }),
  // Run private sessions (toggle for any product/course)
  private_sessions: Joi.boolean().optional().messages({
    'boolean.base': 'private_sessions must be a boolean',
  }),
  // Private session configs (when private_sessions is true)
  private_session_configs: Joi.array()
    .items(privateSessionConfigSchema)
    .min(0)
    .optional()
    .allow(null)
    .messages({
      'array.base': 'private_session_configs must be an array',
      'array.min': 'private_session_configs must have at least 0 items',
    }),
})
  .custom((value, helpers) => {
    if (value.product_type === 'COURSE') {
      const errors: string[] = [];
      if (!value.skill_level) {
        errors.push('skill_level is required when product_type is COURSE');
      } else if (!['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'ALL'].includes(value.skill_level)) {
        errors.push('skill_level must be one of: BEGINNER, INTERMEDIATE, ADVANCED, ALL');
      }
      if (!value.format) {
        errors.push('format is required when product_type is COURSE');
      } else if (!['ONLINE', 'IN_PERSON'].includes(value.format)) {
        errors.push('format must be one of: ONLINE, IN_PERSON');
      }
      if (!value.course_type) {
        errors.push('course_type is required when product_type is COURSE');
      } else if (!['FIXED', 'FLEXIBLE'].includes(value.course_type)) {
        errors.push('course_type must be one of: FIXED, FLEXIBLE');
      } else {
        // Validate based on course_type
        if (value.course_type === 'FIXED') {
          if (!value.start_date) {
            errors.push('start_date is required when course_type is FIXED');
          }
          if (!value.end_date) {
            errors.push('end_date is required when course_type is FIXED');
          }
          if (!value.registration_start) {
            errors.push('registration_start is required when course_type is FIXED');
          }
          if (!value.registration_end) {
            errors.push('registration_end is required when course_type is FIXED');
          }
          // Validate date order for FIXED courses
          if (value.start_date && value.end_date && value.registration_start && value.registration_end) {
            const startDate = new Date(value.start_date);
            const endDate = new Date(value.end_date);
            const regStart = new Date(value.registration_start);
            const regEnd = new Date(value.registration_end);

            if (regStart >= startDate) {
              errors.push('registration_start must be before start_date');
            }
            if (startDate >= endDate) {
              errors.push('start_date must be before end_date');
            }
            if (regEnd >= endDate) {
              errors.push('registration_end must be before end_date');
            }
            if (regStart >= regEnd) {
              errors.push('registration_start must be before registration_end');
            }
          }
        } else if (value.course_type === 'FLEXIBLE') {
          if (!value.total_days || value.total_days < 1) {
            errors.push('total_days is required and must be at least 1 when course_type is FLEXIBLE');
          }
          if (!value.registration_start) {
            errors.push('registration_start is required when course_type is FLEXIBLE');
          }
          // registration_end is optional for FLEXIBLE courses
          if (value.registration_start && value.registration_end) {
            const regStart = new Date(value.registration_start);
            const regEnd = new Date(value.registration_end);
            if (regStart >= regEnd) {
              errors.push('registration_start must be before registration_end');
            }
          }
        }
      }
      if (errors.length > 0) {
        return helpers.error('any.custom', { message: errors.join(', ') });
      }
    }
    return value;
  })
  .options({ abortEarly: false });

export const updateProductBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).optional(),
  description: stringOrNull(1000).optional(),
  shortDescription: stringOrNull(500).optional(),
  base_price_card_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'base_price_card_id must be a number',
  }),
  is_tax_inclusive: Joi.boolean().optional(),
  // product_type: Joi.any().forbidden().messages({
  //   'any.unknown': 'the product type can\'t be change once the product is created',
  // }),
  status: Joi.string().valid('DRAFT', 'PUBLISHED', 'ARCHIVED').optional(),
  private_sessions: Joi.boolean().optional().messages({
    'boolean.base': 'private_sessions must be a boolean',
  }),
  // Backward compatible: previously accepted string URLs; now supports structured product images
  images: Joi.array()
    .items(Joi.alternatives().try(Joi.string().allow(''), productImageSchema))
    .min(0)
    .optional(),
  category_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'category_id must be a number',
  }),
  addons: Joi.array().items(Joi.number().integer().positive()).min(0).optional(),
  attributes: Joi.array().items(Joi.number().integer().positive()).min(0).optional(),
  bundle_items: Joi.array().items(bundleItemSchema).min(0).optional(),
  product_prices: Joi.array().items(productPriceSchema).min(0).optional(),
  distribution_channel: Joi.array()
    .items(
      Joi.object({
        business_unit_id: Joi.number().integer().positive().required().messages({
          'number.base': 'business_unit_id must be a number',
        }),
        location_id: Joi.number().integer().positive().allow(null).optional().messages({
          'number.base': 'location_id must be a number',
        }),
        sub_location_id: Joi.number().integer().positive().allow(null).optional().messages({
          'number.base': 'sub_location_id must be a number',
        }),
      }),
    )
    .min(0)
    .optional(),
  // access_rules: Joi.array().items(accessRuleSchema).min(0).optional(),
  // product_capacity: Joi.array().items(productCapacitySchema).min(0).optional(),
  product_time_slots: Joi.array().items(Joi.number().integer().positive()).min(0).optional(),
  instructors: Joi.array().items(Joi.number().integer().positive()).min(0).optional().messages({
    'number.base': 'instructor_id must be a number',
    'number.integer': 'instructor_id must be an integer',
    'number.positive': 'instructor_id must be positive',
    'any.required': 'instructor_id is required',
  }),
  business_unit_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'business_unit_id must be a number',
  }),
  location_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'location_id must be a number',
  }),
  sub_location_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'sub_location_id must be a number',
  }),
  // COURSE-specific fields (only when product_type is COURSE)
  thumbnail_url: stringOrNull().optional().messages({
    'string.uri': 'thumbnail_url must be a valid URL',
  }),
  min_age: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'min_age must be a number',
    'number.integer': 'min_age must be an integer',
    'number.min': 'min_age must be 0 or greater',
  }),
  max_age: Joi.number().integer().min(0).allow(null).optional().messages({
    'number.base': 'max_age must be a number',
    'number.integer': 'max_age must be an integer',
    'number.min': 'max_age must be 0 or greater',
  }),
  skill_level: Joi.string()
    .valid('BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'ALL')
    .optional()
    .messages({
      'string.base': 'skill_level must be a string',
      'any.only': 'skill_level must be one of: BEGINNER, INTERMEDIATE, ADVANCED, ALL',
    }),
  prerequisites: Joi.array().items(Joi.string()).optional().messages({
    'array.base': 'prerequisites must be an array',
    'string.base': 'each prerequisite must be a string',
  }),
  format: Joi.string().valid('ONLINE', 'IN_PERSON').optional().messages({
    'string.base': 'format must be a string',
    'any.only': 'format must be one of: ONLINE, IN_PERSON',
  }),
  learning_objectives: Joi.array().items(Joi.string()).optional().messages({
    'array.base': 'learning_objectives must be an array',
    'string.base': 'each learning objective must be a string',
  }),
  materials_included: Joi.array().items(Joi.string()).optional().messages({
    'array.base': 'materials_included must be an array',
    'string.base': 'each material must be a string',
  }),
  materials_required: Joi.array().items(Joi.string()).optional().messages({
    'array.base': 'materials_required must be an array',
    'string.base': 'each material must be a string',
  }),
  is_featured: Joi.boolean().optional().messages({
    'boolean.base': 'is_featured must be a boolean',
  }),
  accessibility_notes: stringOrNull().optional(),
  // Course session fields (only when product_type is COURSE)
  is_virtual: Joi.boolean().optional().messages({
    'boolean.base': 'is_virtual must be a boolean',
  }),
  meeting_link: stringOrNull().uri().optional().messages({
    'string.uri': 'meeting_link must be a valid URL',
  }),
  meeting_platform: stringOrNull().optional(),
  max_capacity: Joi.number().integer().min(1).allow(null).optional().messages({
    'number.base': 'max_capacity must be a number',
    'number.integer': 'max_capacity must be an integer',
    'number.min': 'max_capacity must be at least 1',
  }),
  instructor_notes: stringOrNull().optional(),
  participant_notes: stringOrNull().optional(),
  start_date: Joi.date().allow(null).optional().messages({
    'date.base': 'start_date must be a valid date',
  }),
  end_date: Joi.date().allow(null).optional().messages({
    'date.base': 'end_date must be a valid date',
  }),
  registration_start: Joi.date().allow(null).optional().messages({
    'date.base': 'registration_start must be a valid date',
  }),
  registration_end: Joi.date().allow(null).optional().messages({
    'date.base': 'registration_end must be a valid date',
  }),
  course_type: Joi.string().valid('FIXED', 'FLEXIBLE').optional().messages({
    'string.base': 'course_type must be a string',
    'any.only': 'course_type must be one of: FIXED, FLEXIBLE',
  }),
  total_days: Joi.number().integer().min(1).allow(null).optional().messages({
    'number.base': 'total_days must be a number',
    'number.integer': 'total_days must be an integer',
    'number.min': 'total_days must be at least 1',
  }),
  days_of_week: Joi.array()
    .items(Joi.string().valid('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'))
    .min(0)
    .max(7)
    .optional()
    .messages({
      'array.base': 'days_of_week must be an array',
      'string.base': 'each day must be a string',
      'any.only': 'each day must be one of: MON, TUE, WED, THU, FRI, SAT, SUN',
      'array.max': 'days_of_week cannot have more than 7 days',
    }),
  // Course modules (only when product_type is COURSE)
  course_modules: Joi.array()
    .items(
      Joi.object({
        id: Joi.number().integer().positive().optional().messages({
          'number.base': 'module id must be a number',
          'number.integer': 'module id must be an integer',
          'number.positive': 'module id must be positive',
        }),
        title: Joi.string().optional().messages({
          'string.base': 'module title must be a string',
        }),
        description: stringOrNull().optional(),
        content: stringOrNull().optional(),
        module_number: Joi.number().integer().min(1).optional().messages({
          'number.base': 'module_number must be a number',
          'number.integer': 'module_number must be an integer',
          'number.min': 'module_number must be at least 1',
        }),
        learning_objectives: Joi.array().items(Joi.string()).optional().messages({
          'array.base': 'learning_objectives must be an array',
          'string.base': 'each learning objective must be a string',
        }),
        resources: Joi.array().items(Joi.string()).optional().messages({
          'array.base': 'resources must be an array',
          'string.base': 'each resource must be a string',
        }),
        sort_order: Joi.number().integer().min(0).allow(null).optional().messages({
          'number.base': 'sort_order must be a number',
          'number.integer': 'sort_order must be an integer',
          'number.min': 'sort_order must be 0 or greater',
        }),
        is_active: Joi.boolean().optional().messages({
          'boolean.base': 'is_active must be a boolean',
        }),
      }),
    )
    .optional(),
  // Course sessions (only when product_type is COURSE)
  course_sessions: Joi.array().items(courseSessionSchema).min(0).optional().messages({
    'array.base': 'course_sessions must be an array',
  }),
  // Course pricing (only when product_type is COURSE)
  course_pricing: Joi.array()
    .items(
      Joi.object({
        id: Joi.number().integer().positive().optional().messages({
          'number.base': 'id must be a number',
          'number.integer': 'id must be an integer',
          'number.positive': 'id must be positive',
        }),
        days_per_week: Joi.number().integer().min(1).max(7).allow(null).optional().messages({
          'number.base': 'days_per_week must be a number',
          'number.integer': 'days_per_week must be an integer',
          'number.min': 'days_per_week must be at least 1',
          'number.max': 'days_per_week cannot exceed 7',
        }),
        session_count: Joi.number().integer().min(1).allow(null).optional().messages({
          'number.base': 'session_count must be a number',
          'number.integer': 'session_count must be an integer',
          'number.min': 'session_count must be at least 1',
        }),
        pricing_type: Joi.string().valid('WEEKLY', 'SESSION_BASED').allow(null).optional().messages({
          'any.only': 'pricing_type must be either WEEKLY or SESSION_BASED',
        }),
        price_card_id: Joi.number().integer().positive().required().messages({
          'number.base': 'price_card_id must be a number',
          'number.integer': 'price_card_id must be an integer',
          'number.positive': 'price_card_id must be positive',
          'any.required': 'price_card_id is required',
        }),
        is_active: Joi.boolean().optional().messages({
          'boolean.base': 'is_active must be a boolean',
        }),
      }).custom((value, helpers) => {
        const pricingType = value.pricing_type || (value.session_count && !value.days_per_week ? 'SESSION_BASED' : value.days_per_week ? 'WEEKLY' : null);
        
        if (pricingType === 'SESSION_BASED') {
          if (value.days_per_week !== null && value.days_per_week !== undefined) {
            return helpers.error('any.custom', {
              message: 'For SESSION_BASED pricing, days_per_week must be null',
            });
          }
        } else if (pricingType === 'WEEKLY' || value.days_per_week) {
          if (!value.days_per_week || value.days_per_week < 1 || value.days_per_week > 7) {
            return helpers.error('any.custom', {
              message: 'For WEEKLY pricing, days_per_week must be between 1 and 7',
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
      'array.base': 'course_pricing must be an array',
      'array.min': 'course_pricing must have at least 0 items',
    }),
  // PRIVATE_SESSION-specific fields (only when product_type is PRIVATE_SESSION)
  private_session_configs: Joi.array()
    .items(privateSessionConfigSchema)
    .min(0)
    .optional()
    .allow(null)
    .messages({
      'array.base': 'private_session_configs must be an array',
      'array.min': 'private_session_configs must have at least 0 items',
    }),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });

export const getAllTimeSlotRangesParamsSchema = Joi.object({
  business_unit_id: Joi.number().integer().positive().required().messages({
    'number.base': 'business_unit_id must be a number',
    'any.required': 'business_unit_id is required',
  }),
  location_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'location_id must be a number',
  }),
  sub_location_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'sub_location_id must be a number',
  }),
  isCopyMode: Joi.boolean().optional(),
}).options({ abortEarly: false });

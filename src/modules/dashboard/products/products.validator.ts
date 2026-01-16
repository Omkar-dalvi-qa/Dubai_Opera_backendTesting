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
  sortBy: Joi.string()
    .valid('id', 'name', 'sku', 'created_at', 'updated_at')
    .default('created_at')
    .messages({
      'string.base': 'sortBy must be a string',
      'any.only': 'sortBy must be one of: id, name, sku, created_at, updated_at',
    }),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc').messages({
    'string.base': 'sortOrder must be a string',
    'any.only': 'sortOrder must be either "asc" or "desc"',
  }),
  product_type: Joi.string().valid('SINGLE', 'BUNDLE', 'COURSE').allow(null, '').optional().messages({
    'string.base': 'product_type must be a string',
    'any.only': 'product_type must be one of: SINGLE, BUNDLE, COURSE',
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
  product_type: Joi.string().valid('SINGLE', 'BUNDLE', 'COURSE').optional(),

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
  start_date: Joi.date().optional().messages({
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
  duration_minutes: Joi.number().integer().min(1).optional().messages({
    'number.base': 'duration_minutes must be a number',
    'number.integer': 'duration_minutes must be an integer',
    'number.min': 'duration_minutes must be at least 1',
  }),
  total_days: Joi.number().integer().min(1).default(1).optional().messages({
    'number.base': 'total_days must be a number',
    'number.integer': 'total_days must be an integer',
    'number.min': 'total_days must be at least 1',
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
        duration_minutes: Joi.number().integer().min(0).allow(null).optional().messages({
          'number.base': 'duration_minutes must be a number',
          'number.integer': 'duration_minutes must be an integer',
          'number.min': 'duration_minutes must be 0 or greater',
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
})
  .when(Joi.ref('product_type'), {
    is: 'COURSE',
    then: Joi.object({
      skill_level: Joi.string()
        .valid('BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'ALL')
        .required()
        .messages({
          'any.required': 'skill_level is required when product_type is COURSE',
          'any.only': 'skill_level must be one of: BEGINNER, INTERMEDIATE, ADVANCED, ALL',
        }),
      format: Joi.string().valid('ONLINE', 'IN_PERSON').required().messages({
        'any.required': 'format is required when product_type is COURSE',
        'any.only': 'format must be one of: ONLINE, IN_PERSON',
      }),
      start_date: Joi.date().required().messages({
        'any.required': 'start_date is required when product_type is COURSE',
      }),
      end_date: Joi.date().allow(null).optional().messages({
        'date.base': 'end_date must be a valid date',
      }),
      duration_minutes: Joi.number().integer().min(1).required().messages({
        'any.required': 'duration_minutes is required when product_type is COURSE',
      }),
    }),
    otherwise: Joi.object(),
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
  product_type: Joi.string().valid('SINGLE', 'BUNDLE', 'COURSE').optional(),
  status: Joi.string().valid('DRAFT', 'PUBLISHED', 'ARCHIVED').optional(),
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
  start_date: Joi.date().optional().messages({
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
  duration_minutes: Joi.number().integer().min(1).optional().messages({
    'number.base': 'duration_minutes must be a number',
    'number.integer': 'duration_minutes must be an integer',
    'number.min': 'duration_minutes must be at least 1',
  }),
  total_days: Joi.number().integer().min(1).optional().messages({
    'number.base': 'total_days must be a number',
    'number.integer': 'total_days must be an integer',
    'number.min': 'total_days must be at least 1',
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
        duration_minutes: Joi.number().integer().min(0).allow(null).optional().messages({
          'number.base': 'duration_minutes must be a number',
          'number.integer': 'duration_minutes must be an integer',
          'number.min': 'duration_minutes must be 0 or greater',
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

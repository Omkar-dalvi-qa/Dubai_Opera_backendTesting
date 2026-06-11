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

export const addonIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'Addon ID must be a number',
    'number.integer': 'Addon ID must be an integer',
    'number.positive': 'Addon ID must be positive',
    'any.required': 'Addon ID is required',
  }),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkAddonQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'ids must be a string',
    'any.required': 'ids query parameter is required',
  }),
});

export const getAllAddonsQuerySchema = Joi.object({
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
  addon_type: Joi.string().valid('FNB', 'MERCHANDISE', 'NO_CATEGORY').optional().messages({
    'string.base': 'Addon type must be a string',
    'any.only': 'Addon type must be either FNB, MERCHANDISE, or NO_CATEGORY',
  }),
  is_all: Joi.boolean().default(false).messages({
    'boolean.base': 'Is all must be a boolean',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Is active must be a boolean',
  }),
  is_required: Joi.boolean().optional().messages({
    'boolean.base': 'Is required must be a boolean',
  }),
  product_type: Joi.string().valid('SINGLE', 'EVENT').optional().messages({
    'string.base': 'Product type must be a string',
    'any.only': 'Product type must be either SINGLE or EVENT',
  }),
  created_at_min: Joi.string().optional().messages({
    'string.base': 'Created at (min) must be a string',
  }),
  created_at_max: Joi.string().optional().messages({
    'string.base': 'Created at (max) must be a string',
  }),
  sort: Joi.string()
    .valid(
      'id:asc', 'id:desc', 'name:asc', 'name:desc', 'sort_order:asc', 'sort_order:desc', 'is_required:asc', 'is_required:desc', 'is_active:asc', 'is_active:desc'
    )
    .default('sort_order:asc')
    .messages({
      'string.base': 'Sort must be a string',
      'any.only': 'Sort must be one of: id, name, sort_order, is_required, is_active',
    }),
  sortOrder: Joi.string().valid('asc', 'desc').default('asc').messages({
    'string.base': 'Sort order must be a string',
    'any.only': 'Sort order must be either "asc" or "desc"',
  }),
}).options({ abortEarly: false });

export const createAddonBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).required().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 1 character long',
    'string.max': 'Name must not exceed 255 characters',
    'any.required': 'Name is required',
    'string.empty': 'Name cannot be empty',
  }),
  description: stringOrNull(1000).optional(),
  product_type: Joi.string().valid('SINGLE', 'EVENT').default('SINGLE').messages({
    'string.base': 'Product type must be a string',
    'any.only': 'Product type must be either SINGLE or EVENT',
  }),
  addon_type: Joi.string().valid('FNB', 'MERCHANDISE', 'NO_CATEGORY').default('NO_CATEGORY').messages({
    'string.base': 'Addon type must be a string',
    'any.only': 'Addon type must be either FNB, MERCHANDISE, or NO_CATEGORY',
  }),
  is_required: Joi.boolean().default(false).messages({
    'boolean.base': 'Is required must be a boolean',
  }),
  quantity_equals_ticket_count: Joi.boolean().default(false).messages({
    'boolean.base': 'Quantity equals ticket count must be a boolean',
  }),
  default_stock_quantity: Joi.number().integer().min(0).default(0).messages({
    'number.base': 'Default stock quantity must be a number',
    'number.integer': 'Default stock quantity must be an integer',
    'number.min': 'Default stock quantity must be at least 0',
  }),
  image_url: stringOrNull(500).optional(),
  price: Joi.number().min(0).precision(2).default(0).messages({
    'number.base': 'Price must be a number',
    'number.min': 'Price must be at least 0',
  }),
  sort_order: Joi.number().integer().min(0).default(0).messages({
    'number.base': 'Sort order must be a number',
    'number.integer': 'Sort order must be an integer',
    'number.min': 'Sort order must be at least 0',
  }),
  valid_from: Joi.date().allow(null).optional().messages({
    'date.base': 'Valid from must be a valid date',
  }),
  valid_to: Joi.date().allow(null).optional().messages({
    'date.base': 'Valid to must be a valid date',
  }),
  days_of_week: Joi.array().items(Joi.string()).default([]).messages({
    'array.base': 'Days of week must be an array',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Is active must be a boolean',
  }),
  availability: Joi.when('product_type', {
    is: 'EVENT',
    then: Joi.array()
      .items(
        Joi.object({
          start_time: Joi.alternatives()
            .try(
              Joi.string()
                .pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
                .messages({
                  'string.pattern.base': 'Start time must be in HH:mm format (e.g., "09:30" or "14:00")',
                  'string.empty': 'Start time cannot be empty',
                }),
              Joi.date(),
            )
            .required()
            .messages({
              'any.required': 'Start time is required',
              'alternatives.match': 'Start time must be a valid time string (HH:mm) or date',
            }),
          end_time: Joi.alternatives()
            .try(
              Joi.string()
                .pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
                .messages({
                  'string.pattern.base': 'End time must be in HH:mm format (e.g., "09:30" or "14:00")',
                  'string.empty': 'End time cannot be empty',
                }),
              Joi.date(),
            )
            .required()
            .messages({
              'any.required': 'End time is required',
              'alternatives.match': 'End time must be a valid time string (HH:mm) or date',
            }),
          is_active: Joi.boolean().default(true).messages({
            'boolean.base': 'Is active must be a boolean',
          }),
        }),
      )
      .default([]),
    otherwise: Joi.array()
      .items(
        Joi.object({
          start_time: Joi.alternatives()
            .try(
              Joi.string()
                .pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
                .messages({
                  'string.pattern.base': 'Start time must be in HH:mm format (e.g., "09:30" or "14:00")',
                  'string.empty': 'Start time cannot be empty',
                }),
              Joi.date(),
            )
            .required()
            .messages({
              'any.required': 'Start time is required',
              'alternatives.match': 'Start time must be a valid time string (HH:mm) or date',
            }),
          end_time: Joi.alternatives()
            .try(
              Joi.string()
                .pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
                .messages({
                  'string.pattern.base': 'End time must be in HH:mm format (e.g., "09:30" or "14:00")',
                  'string.empty': 'End time cannot be empty',
                }),
              Joi.date(),
            )
            .required()
            .messages({
              'any.required': 'End time is required',
              'alternatives.match': 'End time must be a valid time string (HH:mm) or date',
            }),
          is_active: Joi.boolean().default(true).messages({
            'boolean.base': 'Is active must be a boolean',
          }),
        }),
      )
      .min(1)
      .required()
      .messages({
        'array.base': 'Availability must be an array',
        'array.min': 'At least one availability time slot is required',
        'any.required': 'Availability is required',
      }),
  }),
}).options({ abortEarly: false });

export const updateAddonBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).optional().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 1 character long',
    'string.max': 'Name must not exceed 255 characters',
  }),
  description: stringOrNull(1000).optional(),
  product_type: Joi.string().valid('SINGLE', 'EVENT').optional().messages({
    'string.base': 'Product type must be a string',
    'any.only': 'Product type must be either SINGLE or EVENT',
  }),
  addon_type: Joi.string().valid('FNB', 'MERCHANDISE', 'NO_CATEGORY').default('NO_CATEGORY').messages({
    'string.base': 'Addon type must be a string',
    'any.only': 'Addon type must be either FNB, MERCHANDISE, or NO_CATEGORY',
  }),
  is_required: Joi.boolean().optional().messages({
    'boolean.base': 'Is required must be a boolean',
  }),
  quantity_equals_ticket_count: Joi.boolean().optional().messages({
    'boolean.base': 'Quantity equals ticket count must be a boolean',
  }),
  default_stock_quantity: Joi.number().integer().min(0).optional().messages({
    'number.base': 'Default stock quantity must be a number',
    'number.integer': 'Default stock quantity must be an integer',
    'number.min': 'Default stock quantity must be at least 0',
  }),
  image_url: stringOrNull(500).optional(),
  price: Joi.number().min(0).precision(2).optional().messages({
    'number.base': 'Price must be a number',
    'number.min': 'Price must be at least 0',
  }),
  sort_order: Joi.number().integer().min(0).optional().messages({
    'number.base': 'Sort order must be a number',
    'number.integer': 'Sort order must be an integer',
    'number.min': 'Sort order must be at least 0',
  }),
  valid_from: Joi.date().allow(null).optional().messages({
    'date.base': 'Valid from must be a valid date',
  }),
  valid_to: Joi.date().allow(null).optional().messages({
    'date.base': 'Valid to must be a valid date',
  }),
  days_of_week: Joi.array().items(Joi.string()).optional().messages({
    'array.base': 'Days of week must be an array',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Is active must be a boolean',
  }),
  availability: Joi.when('product_type', {
    is: 'EVENT',
    then: Joi.array()
      .items(
        Joi.object({
          start_time: Joi.alternatives()
            .try(
              Joi.string()
                .pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
                .messages({
                  'string.pattern.base': 'Start time must be in HH:mm format (e.g., "09:30" or "14:00")',
                  'string.empty': 'Start time cannot be empty',
                }),
              Joi.date(),
            )
            .required()
            .messages({
              'any.required': 'Start time is required',
              'alternatives.match': 'Start time must be a valid time string (HH:mm) or date',
            }),
          end_time: Joi.alternatives()
            .try(
              Joi.string()
                .pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
                .messages({
                  'string.pattern.base': 'End time must be in HH:mm format (e.g., "09:30" or "14:00")',
                  'string.empty': 'End time cannot be empty',
                }),
              Joi.date(),
            )
            .required()
            .messages({
              'any.required': 'End time is required',
              'alternatives.match': 'End time must be a valid time string (HH:mm) or date',
            }),
          is_active: Joi.boolean().default(true).messages({
            'boolean.base': 'Is active must be a boolean',
          }),
        }),
      )
      .optional(),
    otherwise: Joi.array()
      .items(
        Joi.object({
          start_time: Joi.alternatives()
            .try(
              Joi.string()
                .pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
                .messages({
                  'string.pattern.base': 'Start time must be in HH:mm format (e.g., "09:30" or "14:00")',
                  'string.empty': 'Start time cannot be empty',
                }),
              Joi.date(),
            )
            .required()
            .messages({
              'any.required': 'Start time is required',
              'alternatives.match': 'Start time must be a valid time string (HH:mm) or date',
            }),
          end_time: Joi.alternatives()
            .try(
              Joi.string()
                .pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
                .messages({
                  'string.pattern.base': 'End time must be in HH:mm format (e.g., "09:30" or "14:00")',
                  'string.empty': 'End time cannot be empty',
                }),
              Joi.date(),
            )
            .required()
            .messages({
              'any.required': 'End time is required',
              'alternatives.match': 'End time must be a valid time string (HH:mm) or date',
            }),
          is_active: Joi.boolean().default(true).messages({
            'boolean.base': 'Is active must be a boolean',
          }),
        }),
      )
      .min(1)
      .optional()
      .messages({
        'array.base': 'Availability must be an array',
        'array.min': 'At least one availability time slot is required',
      }),
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided for update',
  })
  .options({ abortEarly: false });

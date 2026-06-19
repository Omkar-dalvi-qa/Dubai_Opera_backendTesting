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
      'string.max': `Value must not exceed ${max} characters`,
    });
  }

  return schema;
};

export const priceCardIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'Price card ID must be a number',
    'number.integer': 'Price card ID must be an integer',
    'number.positive': 'Price card ID must be a positive number',
    'any.required': 'Price card ID is required',
  }),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkPriceCardQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'Price card IDs must be a comma-separated string',
    'any.required': 'At least one price card ID is required',
  }),
});

export const getAllPriceCardsQuerySchema = Joi.object({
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
  business_unit_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Business unit ID must be a number',
    'number.integer': 'Business unit ID must be an integer',
    'number.positive': 'Business unit ID must be a positive number',
  }),
  sort: Joi.string().valid('created_at:asc', 'created_at:desc', 'updated_at:asc', 'updated_at:desc', 'name:asc', 'name:desc', 'is_active:asc', 'is_active:desc', 'business_unit_id:asc', 'business_unit_id:desc').default('created_at:desc').messages({
    'string.base': 'Sort must be a string',
    'any.only': 'Sort must be one of: created at, updated at, name, active status, or business unit',
  }),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc').messages({
    'string.base': 'Sort order must be a string',
    'any.only': 'Sort order must be either ascending or descending',
  }),
  is_limited: Joi.boolean().default(false).messages({
    'boolean.base': 'Limited view must be true or false',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
}).options({ abortEarly: false });

const priceCardClassSchema = Joi.object({
  ticket_class_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Ticket class ID must be a number',
    'number.integer': 'Ticket class ID must be an integer',
    'number.positive': 'Ticket class ID must be a positive number',
    'any.required': 'Ticket class ID is required',
  }),
  class_price: Joi.number().min(0).optional().messages({
    'number.base': 'Class price must be a number',
    'number.min': 'Class price must be at least 0',
  }),
  ticket_types: Joi.array()
    .items(
      Joi.object({
        ticket_type_id: Joi.number().integer().positive().required().messages({
          'number.base': 'Ticket type ID must be a number',
          'number.integer': 'Ticket type ID must be an integer',
          'number.positive': 'Ticket type ID must be a positive number',
          'any.required': 'Ticket type ID is required',
        }),
        price: Joi.number().min(0).precision(2).required().messages({
          'number.base': 'Price must be a number',
          'number.min': 'Price must be at least 0',
          'any.required': 'Price is required',
        }),
      }),
    )
    .default([])
    .messages({
      'array.base': 'Ticket types must be an array',
    }),
});

export const createPriceCardBodySchema = Joi.object({
  name: Joi.string().trim().uppercase().min(3).max(255).required().messages({
    'string.base': 'Price card name must be a string',
    'string.empty': 'Price card name is required',
    'string.min': 'Price card name must be at least 3 characters long',
    'string.max': 'Price card name must not exceed 255 characters',
    'any.required': 'Price card name is required',
  }),
  description: stringOrNull(255).optional().messages({
    'string.max': 'Description must not exceed 255 characters',
  }),
  color: stringOrNull(50).optional(),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Active status must be true or false',
  }),
  price_on_class: Joi.boolean().default(true).messages({
    'boolean.base': 'Price on class must be true or false',
  }),
  classes: Joi.array().items(priceCardClassSchema).min(1).required().messages({
    'array.min': 'At least one class is required',
    'any.required': 'Classes are required',
  }),
  business_unit_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Business unit ID must be a number',
    'number.integer': 'Business unit ID must be an integer',
    'number.positive': 'Business unit ID must be a positive number',
    'any.required': 'Business unit ID is required',
  }),
  isCopyMode: Joi.boolean().optional().messages({
    'boolean.base': 'Copy mode must be true or false',
  }),
})
  .custom((value, helpers) => {
    const priceOnClass = value.price_on_class !== false;
    const classes = value.classes;
    if (!Array.isArray(classes)) return value;
    for (let i = 0; i < classes.length; i++) {
      const c = classes[i];
      if (priceOnClass) {
        if (
          c.class_price === undefined ||
          c.class_price === null ||
          Number.isNaN(Number(c.class_price))
        ) {
          return helpers.error('any.required', {
            message: `classes[${i}].class_price is required when price_on_class is true`,
          });
        }
      } else if (!Array.isArray(c.ticket_types) || c.ticket_types.length === 0) {
        return helpers.error('any.required', {
          message: `classes[${i}].ticket_types must include at least one ticket type with price when price_on_class is false`,
        });
      }
    }
    return value;
  })
  .options({ abortEarly: false });

export const updatePriceCardBodySchema = Joi.object({
  name: Joi.string().trim().uppercase().min(3).max(255).optional().messages({
    'string.base': 'Price card name must be a string',
    'string.empty': 'Price card name is required',
    'string.min': 'Price card name must be at least 3 characters long',
    'string.max': 'Price card name must not exceed 255 characters',
  }),
  description: stringOrNull(255).optional().messages({
    'string.max': 'Description must not exceed 255 characters',
  }),
  color: stringOrNull(50).optional(),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
  price_on_class: Joi.boolean().optional().messages({
    'boolean.base': 'Price on class must be true or false',
  }),
  classes: Joi.array().items(priceCardClassSchema).min(1).optional().messages({
    'array.min': 'At least one class is required when classes are provided',
  }),
  business_unit_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Business unit ID must be a number',
    'number.integer': 'Business unit ID must be an integer',
    'number.positive': 'Business unit ID must be a positive number',
  }),
  isCopyMode: Joi.boolean().optional().messages({
    'boolean.base': 'Copy mode must be true or false',
  }),
}).options({ abortEarly: false });

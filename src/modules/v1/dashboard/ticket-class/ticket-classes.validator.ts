import Joi from 'joi';

const numberSchema = Joi.number()
  .integer()
  .positive()
  .allow(null)
  .messages({
    'number.base': 'Must be a number',
    'number.integer': 'Must be an integer',
    'number.positive': 'Must be a positive number',
  });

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

const hexColorSchema = Joi.string()
  .allow(null, '')
  .pattern(/^#[0-9A-Fa-f]{6}$/)
  .custom(value => {
    if (value === '') {
      return null;
    }
    return value;
  })
  .messages({
    'string.pattern.base': 'Color must be a valid hex code (e.g. #3b82f6)',
  });

export const ticketClassIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive()
    .required()
    .messages({
      'number.base': 'Ticket class ID must be a number',
      'number.integer': 'Ticket class ID must be an integer',
      'number.positive': 'Ticket class ID must be a positive number',
      'any.required': 'Ticket class ID is required',
    }),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkTicketClassQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'Ticket class IDs must be a comma-separated string',
    'any.required': 'At least one ticket class ID is required',
  }),
});

export const getAllTicketClassesQuerySchema = Joi.object({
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
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
  sort: Joi.string()
    .valid('created_at:asc', 'created_at:desc', 'updated_at:asc', 'updated_at:desc', 'name:asc', 'name:desc', 'is_active:asc', 'is_active:desc')
    .default('created_at:desc')
    .messages({
      'string.base': 'Sort must be a string',
      'any.only': 'Sort must be one of: created_at, updated_at, name, is_active',
    }),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc').messages({
    'string.base': 'Sort order must be a string',
    'any.only': 'Sort order must be either asc or desc',
  }),
  business_unit_id: numberSchema.optional().messages({
    'number.base': 'Business unit ID must be a number',
  }),
}).options({ abortEarly: false });

export const createTicketClassBodySchema = Joi.object({
  business_unit_id: numberSchema.optional().messages({
    'number.base': 'Business unit ID must be a number',
  }),
  name: Joi.string().trim().uppercase().min(3).max(255).required().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 3 characters',
    'string.max': 'Name must not exceed 255 characters',
    'any.required': 'Name is required',
    'string.empty': 'Name cannot be empty',
  }),
  description: stringOrNull(255).optional(),
  color: hexColorSchema.optional(),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Active status must be true or false',
  }),
}).options({ abortEarly: false });

export const updateTicketClassBodySchema = Joi.object({
  business_unit_id: numberSchema.optional().messages({
    'number.base': 'Business unit ID must be a number',
  }),
  name: Joi.string().trim().uppercase().min(3).max(255).optional().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 3 characters',
    'string.max': 'Name must not exceed 255 characters',
  }),
  description: stringOrNull(255).optional(),
  color: hexColorSchema.optional(),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided to update the ticket class',
  })
  .options({ abortEarly: false });


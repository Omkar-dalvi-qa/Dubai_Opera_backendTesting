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

const jsonSchema = Joi.alternatives()
  .try(
    Joi.object().unknown(true),
    Joi.string()
      .allow(null, '')
      .custom(value => {
        if (value === '') {
          return null;
        }
        try {
          return JSON.parse(value);
        } catch (error) {
          throw new Error('must be valid JSON');
        }
      }),
  )
  .messages({
    'alternatives.match': 'must be a valid JSON object',
  });

const dateSchema = Joi.alternatives()
  .try(Joi.date().iso(), Joi.string().allow(null, '').custom(value => (value === '' ? null : value)))
  .messages({
    'date.format': 'must be a valid ISO date string',
    'alternatives.match': 'must be a valid ISO date string',
  });

export const ticketTypeIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive()
    .required()
    .messages({
      'number.base': 'ticket_type id must be a number',
      'number.integer': 'ticket_type id must be an integer',
      'number.positive': 'ticket_type id must be positive',
      'any.required': 'ticket_type id is required',
    }),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkTicketTypeQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'ids must be a string',
    'any.required': 'ids query parameter is required',
  }),
});

export const getAllTicketTypesQuerySchema = Joi.object({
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
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  sort: Joi.string()
    .valid('created_at:asc', 'created_at:desc', 'updated_at:asc', 'updated_at:desc', 'name:asc', 'name:desc', 'is_active:asc', 'is_active:desc')
    .default('created_at:desc')
    .messages({
      'string.base': 'sortBy must be a string',
      'any.only': 'sortBy must be one of: created_at, updated_at, name',
    }),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc').messages({
    'string.base': 'sortOrder must be a string',
    'any.only': 'sortOrder must be either "asc" or "desc"',
  }),
}).options({ abortEarly: false });

export const createTicketTypeBodySchema = Joi.object({
  name: Joi.string().min(3).max(255).required().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 3 characters long',
    'string.max': 'name must not exceed 255 characters',
    'any.required': 'name is required',
    'string.empty': 'name cannot be empty',
  }),
  description: stringOrNull(500).optional(),
  valid_from: dateSchema.optional(),
  refundable: Joi.boolean().default(false).messages({
    'boolean.base': 'refundable must be a boolean',
  }),
  transferable: Joi.boolean().default(false).messages({
    'boolean.base': 'transferable must be a boolean',
  }),
  allow_reschedule: Joi.boolean().default(false).messages({
    'boolean.base': 'allow_reschedule must be a boolean',
  }),
  default_quantity: Joi.number().integer().min(1).allow(null).optional().messages({
    'number.base': 'default_quantity must be a number',
    'number.integer': 'default_quantity must be an integer',
    'number.min': 'default_quantity must be at least 1',
  }),
  image_url: stringOrNull(500).optional(),
  rules_json: jsonSchema.optional(),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
}).options({ abortEarly: false });

export const updateTicketTypeBodySchema = Joi.object({
  name: Joi.string().min(3).max(255).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 3 characters long',
    'string.max': 'name must not exceed 255 characters',
  }),
  description: stringOrNull(500).optional(),
  valid_from: dateSchema.optional(),
  refundable: Joi.boolean().optional().messages({
    'boolean.base': 'refundable must be a boolean',
  }),
  transferable: Joi.boolean().optional().messages({
    'boolean.base': 'transferable must be a boolean',
  }),
  allow_reschedule: Joi.boolean().optional().messages({
    'boolean.base': 'allow_reschedule must be a boolean',
  }),
  default_quantity: Joi.number().integer().min(1).allow(null).optional().messages({
    'number.base': 'default_quantity must be a number',
    'number.integer': 'default_quantity must be an integer',
    'number.min': 'default_quantity must be at least 1',
  }),
  image_url: stringOrNull(500).optional(),
  rules_json: jsonSchema.optional(),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });


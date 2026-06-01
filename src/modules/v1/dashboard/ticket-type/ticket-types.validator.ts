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
          throw new Error('Must be valid JSON');
        }
      }),
  )
  .messages({
    'alternatives.match': 'Must be a valid JSON object',
  });

const dateSchema = Joi.alternatives()
  .try(Joi.date().iso(), Joi.string().allow(null, '').custom(value => (value === '' ? null : value)))
  .messages({
    'date.format': 'Must be a valid ISO date string',
    'alternatives.match': 'Must be a valid ISO date string',
  });

export const ticketTypeIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive()
    .required()
    .messages({
      'number.base': 'Ticket type ID must be a number',
      'number.integer': 'Ticket type ID must be an integer',
      'number.positive': 'Ticket type ID must be a positive number',
      'any.required': 'Ticket type ID is required',
    }),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkTicketTypeQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'Ticket type IDs must be a comma-separated string',
    'any.required': 'At least one ticket type ID is required',
  }),
});

export const getAllTicketTypesQuerySchema = Joi.object({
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
}).options({ abortEarly: false });

export const createTicketTypeBodySchema = Joi.object({
  name: Joi.string().trim().uppercase().min(3).max(255).required().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 3 characters',
    'string.max': 'Name must not exceed 255 characters',
    'any.required': 'Name is required',
    'string.empty': 'Name cannot be empty',
  }),
  description: stringOrNull(500).optional(),
  valid_from: dateSchema.optional(),
  refundable: Joi.boolean().default(false).messages({
    'boolean.base': 'Refundable must be true or false',
  }),
  transferable: Joi.boolean().default(false).messages({
    'boolean.base': 'Transferable must be true or false',
  }),
  allow_reschedule: Joi.boolean().default(false).messages({
    'boolean.base': 'Allow reschedule must be true or false',
  }),
  default_quantity: Joi.number().integer().min(1).allow(null).optional().messages({
    'number.base': 'Default quantity must be a number',
    'number.integer': 'Default quantity must be an integer',
    'number.min': 'Default quantity must be at least 1',
  }),
  image_url: stringOrNull(500).optional(),
  rules_json: jsonSchema.optional(),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Active status must be true or false',
  }),
}).options({ abortEarly: false });

export const updateTicketTypeBodySchema = Joi.object({
  name: Joi.string().trim().uppercase().min(3).max(255).optional().messages({
    'string.base': 'Name must be a string',
    'string.min': 'Name must be at least 3 characters',
    'string.max': 'Name must not exceed 255 characters',
  }),
  description: stringOrNull(500).optional(),
  valid_from: dateSchema.optional(),
  refundable: Joi.boolean().optional().messages({
    'boolean.base': 'Refundable must be true or false',
  }),
  transferable: Joi.boolean().optional().messages({
    'boolean.base': 'Transferable must be true or false',
  }),
  allow_reschedule: Joi.boolean().optional().messages({
    'boolean.base': 'Allow reschedule must be true or false',
  }),
  default_quantity: Joi.number().integer().min(1).allow(null).optional().messages({
    'number.base': 'Default quantity must be a number',
    'number.integer': 'Default quantity must be an integer',
    'number.min': 'Default quantity must be at least 1',
  }),
  image_url: stringOrNull(500).optional(),
  rules_json: jsonSchema.optional(),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided to update the ticket type',
  })
  .options({ abortEarly: false });


import Joi from 'joi';



const optionalNumberSchema = Joi.number()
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
    'number.base': 'must be a number',
    'number.integer': 'must be an integer',
    'number.positive': 'must be positive',
  });

const descriptionSchema = Joi.string()
  .max(255)
  .allow(null, '')
  .custom(value => {
    if (value === '') {
      return null;
    }
    return value;
  })
  .messages({
    'string.max': 'description must not exceed 255 characters',
  });

export const getAllRolesQuerySchema = Joi.object({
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
  sort: Joi.string().valid(
    'created_at:asc',
    'created_at:desc',
    'updated_at:asc',
    'updated_at:desc',
    'name:asc',
    'name:desc',
    'is_active:asc',
    'is_active:desc',
  ).default('created_at:desc').messages({
    'string.base': 'sortBy must be a string',
    'any.only': 'sortBy must be one of: created_at, updated_at, name',
  }),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc').messages({
    'string.base': 'sortOrder must be a string',
    'any.only': 'sortOrder must be either "asc" or "desc"',
  }),
  organization_id: optionalNumberSchema.optional().messages({
    'number.base': 'organization_id must be a number',
  }),
}).options({ abortEarly: false });

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkRoleQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'ids must be a string',
    'any.required': 'ids query parameter is required',
  }),
});

export const roleIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'id must be a number',
    'number.integer': 'id must be an integer',
    'number.positive': 'id must be positive',
    'any.required': 'id is required',
  }),
});

export const createRoleBodySchema = Joi.object({
  organization_id: optionalNumberSchema.optional().messages({
    'number.base': 'organization_id must be a number',
  }),
  name: Joi.string().min(3).max(100).required().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 3 characters long',
    'string.max': 'name must not exceed 100 characters',
    'any.required': 'name is required',
    'string.empty': 'name cannot be empty',
  }),
  description: descriptionSchema.optional(),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
}).options({ abortEarly: false });

export const updateRoleBodySchema = Joi.object({
  organization_id: optionalNumberSchema.optional().messages({
    'number.base': 'organization_id must be a number',
  }),
  name: Joi.string().min(3).max(100).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 3 characters long',
    'string.max': 'name must not exceed 100 characters',
  }),
  description: descriptionSchema.optional(),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });

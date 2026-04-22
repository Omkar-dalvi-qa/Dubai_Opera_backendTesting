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
    'number.base': 'Must be a number',
    'number.integer': 'Must be an integer',
    'number.positive': 'Must be a positive number',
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
    'string.max': 'Description must not exceed 255 characters',
  });

export const getAllRolesQuerySchema = Joi.object({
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
    'string.base': 'Sort must be a string',
    'any.only': 'Sort must be one of: created_at, updated_at, name, is_active',
  }),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc').messages({
    'string.base': 'Sort order must be a string',
    'any.only': 'Sort order must be either asc or desc',
  }),
  organization_id: optionalNumberSchema.optional().messages({
    'number.base': 'Organization ID must be a number',
  }),
}).options({ abortEarly: false });

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkRoleQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'Role IDs must be a comma-separated string',
    'any.required': 'At least one role ID is required',
  }),
});

export const roleIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'Role ID must be a number',
    'number.integer': 'Role ID must be an integer',
    'number.positive': 'Role ID must be a positive number',
    'any.required': 'Role ID is required',
  }),
});

export const createRoleBodySchema = Joi.object({
  organization_id: optionalNumberSchema.optional().messages({
    'number.base': 'Organization ID must be a number',
  }),
  name: Joi.string().min(3).max(100).required().messages({
    'string.base': 'Role name must be a string',
    'string.min': 'Role name must be at least 3 characters',
    'string.max': 'Role name must not exceed 100 characters',
    'any.required': 'Role name is required',
    'string.empty': 'Role name cannot be empty',
  }),
  description: descriptionSchema.optional(),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Active status must be true or false',
  }),
}).options({ abortEarly: false });

export const updateRoleBodySchema = Joi.object({
  organization_id: optionalNumberSchema.optional().messages({
    'number.base': 'Organization ID must be a number',
  }),
  name: Joi.string().min(3).max(100).optional().messages({
    'string.base': 'Role name must be a string',
    'string.min': 'Role name must be at least 3 characters',
    'string.max': 'Role name must not exceed 100 characters',
  }),
  description: descriptionSchema.optional(),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided to update the role',
  })
  .options({ abortEarly: false });

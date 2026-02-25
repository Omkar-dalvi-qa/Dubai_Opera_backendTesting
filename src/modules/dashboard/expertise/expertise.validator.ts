import Joi from 'joi';

export const getAllExpertisesQuerySchema = Joi.object({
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
  is_all: Joi.string().default(false).messages({
    'string.base': 'Show active only must be a string',
  }),
  is_limited: Joi.string().default(false).messages({
    'string.base': 'Limited view must be a string',
  }),
  sort: Joi.string()
    .valid(
      'created_at:asc',
      'created_at:desc',
      'updated_at:asc',
      'updated_at:desc',
      'name:asc',
      'name:desc',
      'slug:asc',
      'slug:desc',
      'is_active:asc',
      'is_active:desc',
    )
    .default('created_at:desc')
    .messages({
      'string.base': 'Sort must be a string',
      'any.only': 'Sort must be one of: created at, updated at, name, slug, or active status',
    }),
  is_active: Joi.string().optional(),
  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});

export const expertiseIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'Expertise ID must be a number',
    'number.integer': 'Expertise ID must be an integer',
    'number.positive': 'Expertise ID must be a positive number',
    'any.required': 'Expertise ID is required',
  }),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkExpertiseQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'Expertise IDs must be a comma-separated string',
    'any.required': 'At least one expertise ID is required',
  }),
});

export const createExpertiseBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).required().messages({
    'string.base': 'Expertise name must be a string',
    'string.min': 'Expertise name must be at least 2 characters long',
    'string.max': 'Expertise name must not exceed 255 characters',
    'any.required': 'Expertise name is required',
    'string.empty': 'Expertise name cannot be empty',
  }),
  description: Joi.string().optional().messages({
    'string.base': 'Description must be a string',
    'string.empty': 'Description cannot be empty',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Active status must be true or false',
  }),
}).options({ abortEarly: false });

export const updateExpertiseBodySchema = Joi.object({
  name: Joi.string().min(2).max(255).optional().messages({
    'string.base': 'Expertise name must be a string',
    'string.min': 'Expertise name must be at least 2 characters long',
    'string.max': 'Expertise name must not exceed 255 characters',
  }),
  description: Joi.string().optional().messages({
    'string.base': 'Description must be a string',
    'string.empty': 'Description cannot be empty',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided to update the expertise',
  })
  .options({ abortEarly: false });

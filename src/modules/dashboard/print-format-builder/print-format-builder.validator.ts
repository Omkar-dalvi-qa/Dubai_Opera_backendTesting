import Joi from 'joi';

export const createPrintFormatBuilderBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).required().messages({
    'any.required': 'Name is required',
    'string.min': 'Name is required',
    'string.max': 'Name is too long',
  }),
  business_unit_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'business_unit_id must be a number',
  }),
  font_family: Joi.string().optional().allow(null),
  paper_size: Joi.string().optional().allow(null),
  paper_width: Joi.number().optional().allow(null),
  paper_height: Joi.number().optional().allow(null),
  format_type: Joi.string().optional().allow(null),
  html_content: Joi.string().optional().allow(null),
  sdk_content: Joi.string().optional().allow(null),
  elements: Joi.any().optional(),
}).options({ abortEarly: false });

export const updatePrintFormatBuilderBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).optional().messages({
    'string.min': 'Name is required',
    'string.max': 'Name is too long',
  }),
  business_unit_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'business_unit_id must be a number',
  }),
  font_family: Joi.string().optional().allow(null),
  paper_size: Joi.string().optional().allow(null),
  paper_width: Joi.number().optional().allow(null),
  paper_height: Joi.number().optional().allow(null),
  format_type: Joi.string().optional().allow(null),
  html_content: Joi.string().optional().allow(null),
  sdk_content: Joi.string().optional().allow(null),
  elements: Joi.any().optional(),
  is_active: Joi.boolean().optional(),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided for update',
  })
  .options({ abortEarly: false });

export const printFormatBuilderIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'id must be a number',
    'number.integer': 'id must be an integer',
    'number.positive': 'id must be positive',
    'any.required': 'id is required',
  }),

}).options({ abortEarly: false });

export const getAllPrintFormatBuildersQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).optional().messages({
    'number.base': 'page must be a number',
    'number.integer': 'page must be an integer',
    'number.min': 'page must be at least 1',
  }),
  limit: Joi.number().integer().min(1).max(100).optional().messages({
    'number.base': 'limit must be a number',
    'number.integer': 'limit must be an integer',
    'number.min': 'limit must be at least 1',
    'number.max': 'limit must not exceed 100',
  }),
  search: Joi.string().allow('').optional().messages({
    'string.base': 'search must be a string',
  }),
  is_all: Joi.boolean().optional().messages({
    'boolean.base': 'is_all must be a boolean',
  }),
  sort: Joi.string().optional().messages({
    'string.base': 'sort must be a string',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  business_unit_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'business_unit_id must be a number',
  }),
  format_type: Joi.string().optional().allow(null).messages({
    'string.base': 'format_type must be a string',
  }),
}).options({ abortEarly: false });

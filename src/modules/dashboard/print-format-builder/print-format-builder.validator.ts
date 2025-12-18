import Joi from 'joi';

export const createPrintFormatBuilderBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).required().messages({
    'any.required': 'Name is required',
    'string.min': 'Name is required',
    'string.max': 'Name is too long',
  }),
  business_unit_id: Joi.string().uuid().optional().messages({
    'string.guid': 'business_unit_id must be a valid UUID',
  }),
  html_content: Joi.string().optional().allow(null),
  pdf_content: Joi.string().optional().allow(null),
  sdk_content: Joi.string().optional().allow(null),
  elements: Joi.any().optional(),
}).options({ abortEarly: false });

export const updatePrintFormatBuilderBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).optional().messages({
    'string.min': 'Name is required',
    'string.max': 'Name is too long',
  }),
  business_unit_id: Joi.string().uuid().optional().allow(null).messages({
    'string.guid': 'business_unit_id must be a valid UUID',
  }),
  html_content: Joi.string().optional().allow(null),
  pdf_content: Joi.string().optional().allow(null),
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
  id: Joi.string().uuid().required().messages({
    'string.guid': 'Invalid ID format',
    'any.required': 'Print format builder ID is required',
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
}).options({ abortEarly: false });

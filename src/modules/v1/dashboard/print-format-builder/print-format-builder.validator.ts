import Joi from 'joi';

export const createPrintFormatBuilderBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).required().messages({
    'any.required': 'Print format name is required',
    'string.min': 'Print format name is required',
    'string.max': 'Print format name must not exceed 255 characters',
  }),
  business_unit_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Business unit ID must be a number',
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
    'string.min': 'Print format name must be at least 1 character',
    'string.max': 'Print format name must not exceed 255 characters',
  }),
  business_unit_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Business unit ID must be a number',
  }),
  font_family: Joi.string().optional().allow(null),
  paper_size: Joi.string().optional().allow(null),
  paper_width: Joi.number().optional().allow(null),
  paper_height: Joi.number().optional().allow(null),
  format_type: Joi.string().optional().allow(null),
  html_content: Joi.string().optional().allow(null),
  sdk_content: Joi.string().optional().allow(null),
  elements: Joi.any().optional(),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided to update the print format',
  })
  .options({ abortEarly: false });

export const printFormatBuilderIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'Print format builder ID must be a number',
    'number.integer': 'Print format builder ID must be an integer',
    'number.positive': 'Print format builder ID must be a positive number',
    'any.required': 'Print format builder ID is required',
  }),
}).options({ abortEarly: false });

export const getAllPrintFormatBuildersQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).optional().messages({
    'number.base': 'Page must be a number',
    'number.integer': 'Page must be an integer',
    'number.min': 'Page must be at least 1',
  }),
  limit: Joi.number().integer().min(1).max(100).optional().messages({
    'number.base': 'Limit must be a number',
    'number.integer': 'Limit must be an integer',
    'number.min': 'Limit must be at least 1',
    'number.max': 'Limit must not exceed 100',
  }),
  search: Joi.string().allow('').optional().messages({
    'string.base': 'Search must be a string',
  }),
  is_all: Joi.boolean().optional().messages({
    'boolean.base': 'Show active only must be true or false',
  }),
  sort: Joi.string().optional().messages({
    'string.base': 'Sort must be a string',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
  business_unit_id: Joi.number().integer().positive().allow(null).optional().messages({
    'number.base': 'Business unit ID must be a number',
  }),
  format_type: Joi.string().optional().allow(null).messages({
    'string.base': 'Format type must be a string',
  }),
}).options({ abortEarly: false });

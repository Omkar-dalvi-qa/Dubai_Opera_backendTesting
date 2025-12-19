import Joi from 'joi';

// Params schema for routes like /distributers/:id
export const distributerIdParamsSchema = Joi.object({
  id: Joi.string().required().messages({
    'number.base': 'id must be a number',
    'number.integer': 'id must be an integer',
    'number.positive': 'id must be positive',
    'any.required': 'id is required',
  }),
});

// Integration row schema (per entry in the Integrations UI)
const integrationSchema = Joi.object({
  business_unit_id: Joi.number().integer().positive().required().messages({
    'number.base': 'business_unit_id must be a number',
    'number.integer': 'business_unit_id must be an integer',
    'number.positive': 'business_unit_id must be positive',
    'any.required': 'business_unit_id is required',
  }),
  product_ids: Joi.array().items(Joi.number().integer().positive()).min(1).required().messages({
    'number.base': 'product_ids must be an array of numbers',
    'number.integer': 'product_ids must be an array of integers',
    'number.positive': 'product_ids must be an array of positive numbers',
    'array.min': 'at least one product must be selected',
    'any.required': 'product_ids is required',
  }),
  sales_channel_ids: Joi.array().items(Joi.number().integer().positive()).min(1).required().messages({
    'number.base': 'sales_channel_ids must be an array of numbers',
    'number.integer': 'sales_channel_ids must be an array of integers',
    'number.positive': 'sales_channel_ids must be an array of positive numbers',
    'array.min': 'at least one sales channel must be selected',
    'any.required': 'sales_channel_ids is required',
  }),
  api_key: Joi.string().min(1).required().messages({
    'string.base': 'api_key must be a string',
    'string.min': 'api_key must be at least 1 character long',
    'any.required': 'api_key is required',
    'string.empty': 'api_key cannot be empty',
  }),
  api_secret: Joi.string().min(1).required().messages({
    'string.base': 'api_secret must be a string',
    'string.min': 'api_secret must be at least 1 character long',
    'any.required': 'api_secret is required',
    'string.empty': 'api_secret cannot be empty',
  }),
  is_active: Joi.boolean().optional(),
  start_date: Joi.string().optional().allow(null, ''),
  end_date: Joi.string().optional().allow(null, ''),
  settings: Joi.any().optional(),
});

// Body schema for create distributer
export const createDistributerBodySchema = Joi.object({
  name: Joi.string().min(1).required().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 1 character long',
    'any.required': 'name is required',
    'string.empty': 'name cannot be empty',
  }),
  location: Joi.string().optional().allow('', null),
  contact_name: Joi.string().optional().allow('', null),
  contact_email: Joi.string().email().optional().allow('', null),
  contact_phone: Joi.string().optional().allow('', null),
  is_active: Joi.boolean().optional(),
  notes: Joi.string().optional().allow('', null),
  integrations: Joi.array().items(integrationSchema).min(0).required().messages({
    'array.base': 'integrations must be an array',
  }),
});

// For now, update uses the same shape as create
export const updateDistributerBodySchema = createDistributerBodySchema;



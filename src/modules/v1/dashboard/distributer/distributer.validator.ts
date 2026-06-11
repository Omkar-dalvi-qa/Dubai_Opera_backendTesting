import Joi from 'joi';

const distributerSettingsSchema = Joi.object({
  api_access_mode: Joi.string().valid('ALL', 'EXTERNAL').optional().allow(null),
  allowed_days_of_week: Joi.array()
    .items(Joi.string().valid('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'))
    .optional()
    .allow(null),
  allow_voucher_promotions: Joi.boolean().optional(),
}).unknown(true);

// Params schema for routes like /distributers/:id
export const distributerIdParamsSchema = Joi.object({
  id: Joi.string().required().messages({
    'string.base': 'Distributor ID must be a string',
    'any.required': 'Distributor ID is required',
    'string.empty': 'Distributor ID cannot be empty',
  }),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkDistributerQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'Distributor IDs must be a comma-separated string',
    'any.required': 'At least one distributor ID is required',
  }),
});

// Body schema for create distributer
export const createDistributerBodySchema = Joi.object({
  name: Joi.string().min(1).required().messages({
    'string.base': 'Distributor name must be a string',
    'string.min': 'Distributor name must be at least 1 character long',
    'any.required': 'Distributor name is required',
    'string.empty': 'Distributor name cannot be empty',
  }),
  location: Joi.string().optional().allow('', null),
  contact_name: Joi.string().optional().allow('', null),
  contact_email: Joi.string().email().optional().allow('', null),
  contact_phone: Joi.string().optional().allow('', null),
  contact_phone_country_code: Joi.string().optional().allow('', null),
  is_active: Joi.boolean().optional(),
  notes: Joi.string().optional().allow('', null),
  det_seller_code: Joi.string().max(255).optional().allow('', null).messages({
    'string.base': 'DET seller code must be a string',
    'string.max': 'DET seller code must not exceed 255 characters',
  }),
  business_unit_ids: Joi.array()
    .items(Joi.number().integer().positive())
    .min(1)
    .required()
    .messages({
      'array.base': 'Business unit IDs must be an array',
      'array.min': 'At least one business unit must be selected',
      'any.required': 'Business unit IDs are required',
    }),
  product_ids: Joi.array()
    .items(Joi.number().integer().positive())
    .optional()
    .messages({
      'array.base': 'Product IDs must be an array of numbers',
    }),
  api_secret: Joi.string().optional().allow('', null).messages({
    'string.base': 'API secret must be a string',
  }),
  refresh_token: Joi.boolean().optional(),
  start_date: Joi.string().optional().allow(null, ''),
  end_date: Joi.string().optional().allow(null, ''),
  settings: distributerSettingsSchema.optional(),
});

// For now, update uses the same shape as create
export const updateDistributerBodySchema = Joi.object({
  name: Joi.string().min(1).optional().messages({
    'string.base': 'Distributor name must be a string',
    'string.min': 'Distributor name must be at least 1 character long',
    'string.empty': 'Distributor name cannot be empty',
  }),
  location: Joi.string().optional().allow('', null),
  contact_name: Joi.string().optional().allow('', null),
  contact_email: Joi.string().email().optional().allow('', null),
  contact_phone: Joi.string().optional().allow('', null),
  contact_phone_country_code: Joi.string().optional().allow('', null),
  is_active: Joi.boolean().optional(),
  notes: Joi.string().optional().allow('', null),
  det_seller_code: Joi.string().max(255).optional().allow('', null).messages({
    'string.base': 'DET seller code must be a string',
    'string.max': 'DET seller code must not exceed 255 characters',
  }),
  business_unit_ids: Joi.array().items(Joi.number().integer().positive()).min(1).optional().messages({
    'array.base': 'Business unit IDs must be an array',
    'array.min': 'At least one business unit must be selected',
  }),
  product_ids: Joi.array()
    .items(Joi.number().integer().positive())
    .optional()
    .messages({
      'array.base': 'Product IDs must be an array of numbers',
    }),
  // api_key: Joi.string().min(1).optional().messages({
  //   'string.base': 'API key must be a string',
  //   'string.min': 'API key must be at least 1 character long',
  //   'string.empty': 'API key cannot be empty',
  // }),
  api_secret: Joi.string().optional().allow('', null).messages({
    'string.base': 'API secret must be a string',
  }),
  refresh_token: Joi.boolean().optional(),
  start_date: Joi.string().optional().allow(null, ''),
  end_date: Joi.string().optional().allow(null, ''),
  settings: distributerSettingsSchema.optional(),
});




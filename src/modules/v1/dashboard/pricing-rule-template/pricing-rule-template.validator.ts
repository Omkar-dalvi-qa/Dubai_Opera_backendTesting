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
      'string.max': `Value must not exceed ${max} characters`,
    });
  }

  return schema;
};

export const pricingRuleTemplateIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'Pricing rule template ID must be a number',
    'number.integer': 'Pricing rule template ID must be an integer',
    'number.positive': 'Pricing rule template ID must be a positive number',
    'any.required': 'Pricing rule template ID is required',
  }),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkPricingRuleTemplateQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'Pricing rule template IDs must be a comma-separated string',
    'any.required': 'At least one pricing rule template ID is required',
  }),
});

export const getAllPricingRuleTemplatesQuerySchema = Joi.object({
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
  sort: Joi.string().valid('created_at:asc', 'created_at:desc', 'updated_at:asc', 'updated_at:desc', 'name:asc', 'name:desc', 'is_active:asc', 'is_active:desc', 'business_unit_id:asc', 'business_unit_id:desc', 'id:asc', 'id:desc').optional().default('created_at:desc').messages({
    'string.base': 'Sort must be a string',
  }),
  business_unit_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Business unit ID must be a number',
    'number.integer': 'Business unit ID must be an integer',
    'number.positive': 'Business unit ID must be a positive number',
  }),
}).options({ abortEarly: false });

const templateConfigPayloadSchema = Joi.object({
  day_of_week: Joi.string().required().messages({
    'string.base': 'Day of week must be a string',
    'any.required': 'Day of week is required',
  }),
  product_time_slot_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Product time slot ID must be a number',
    'number.integer': 'Product time slot ID must be an integer',
    'number.positive': 'Product time slot ID must be a positive number',
    'any.required': 'Product time slot ID is required',
  }),
  price_card_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Price card ID must be a number',
    'number.integer': 'Price card ID must be an integer',
    'number.positive': 'Price card ID must be a positive number',
    'any.required': 'Price card ID is required',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Active status must be true or false',
  }),
});

const templateConfigurationPayloadSchema = Joi.object({
  date_from: Joi.alternatives().try(Joi.date(), Joi.string().isoDate()).required().messages({
    'any.required': 'Start date is required',
    'alternatives.match': 'Start date must be a valid date',
  }),
  date_to: Joi.alternatives().try(Joi.date(), Joi.string().isoDate()).required().messages({
    'any.required': 'End date is required',
    'alternatives.match': 'End date must be a valid date',
  }),
  priority_order: Joi.number().integer().positive().default(0).messages({
    'number.base': 'Priority order must be a number',
    'number.integer': 'Priority order must be an integer',
    'number.positive': 'Priority order must be a positive number',
  }),
  is_allow_override: Joi.boolean().default(false).messages({
    'boolean.base': 'Allow override must be true or false',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Active status must be true or false',
  }),
  config: Joi.array().items(templateConfigPayloadSchema).optional().messages({
    'array.base': 'Config must be an array',
  }),
});

export const createPricingRuleTemplateBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).required().messages({
    'string.base': 'Template name must be a string',
    'string.min': 'Template name must be at least 1 character long',
    'string.max': 'Template name must not exceed 255 characters',
    'any.required': 'Template name is required',
    'string.empty': 'Template name cannot be empty',
  }),
  description: stringOrNull(1000).optional(),
  business_unit_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Business unit ID must be a number',
    'number.integer': 'Business unit ID must be an integer',
    'number.positive': 'Business unit ID must be a positive number',
    'any.required': 'Business unit ID is required',
  }),
  product_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Product ID must be a number',
    'number.integer': 'Product ID must be an integer',
    'number.positive': 'Product ID must be a positive number',
    'any.required': 'Product ID is required',
  }),
  sale_channel_ids: Joi.array().items(Joi.number().integer().positive()).required().messages({
    'array.base': 'Sale channel IDs must be an array of numbers',
    'any.required': 'At least one sale channel ID is required',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'Active status must be true or false',
  }),
  configurations: Joi.array().items(templateConfigurationPayloadSchema).optional().messages({
    'array.base': 'Configurations must be an array',
  }),
  update_existing: Joi.boolean().default(false).messages({
    'boolean.base': 'Update existing must be true or false',
  }),
}).options({ abortEarly: false });

export const updatePricingRuleTemplateBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).optional().messages({
    'string.base': 'Template name must be a string',
    'string.min': 'Template name must be at least 1 character long',
    'string.max': 'Template name must not exceed 255 characters',
  }),
  description: stringOrNull(1000).optional(),
  business_unit_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Business unit ID must be a number',
    'number.integer': 'Business unit ID must be an integer',
    'number.positive': 'Business unit ID must be a positive number',
  }),
  product_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Product ID must be a number',
    'number.integer': 'Product ID must be an integer',
    'number.positive': 'Product ID must be a positive number',
  }),
  sale_channel_ids: Joi.array().items(Joi.number().integer().positive()).optional().messages({
    'array.base': 'Sale channel IDs must be an array of numbers',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'Active status must be true or false',
  }),
  configurations: Joi.array().items(templateConfigurationPayloadSchema).optional().messages({
    'array.base': 'Configurations must be an array',
  }),
  update_existing: Joi.boolean().optional().messages({
    'boolean.base': 'Update existing must be true or false',
  }),
})
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided to update the pricing rule template',
  })
  .options({ abortEarly: false });

export const checkSchedulesBodySchema = Joi.object({
  business_unit_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Business unit ID must be a number',
    'number.integer': 'Business unit ID must be an integer',
    'number.positive': 'Business unit ID must be a positive number',
    'any.required': 'Business unit ID is required',
  }),
  product_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Product ID must be a number',
    'number.integer': 'Product ID must be an integer',
    'number.positive': 'Product ID must be a positive number',
  }),
  sale_channel_ids: Joi.array().items(Joi.number().integer().positive()).required().messages({
    'array.base': 'Sale channel IDs must be an array of numbers',
    'any.required': 'At least one sale channel ID is required',
  }),
  configurations: Joi.array().items(templateConfigurationPayloadSchema).required().messages({
    'array.base': 'Configurations must be an array',
    'any.required': 'Configurations are required',
  }),
}).options({ abortEarly: false });
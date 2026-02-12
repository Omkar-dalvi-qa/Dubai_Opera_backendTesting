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
      'string.max': `must not exceed ${max} characters`,
    });
  }

  return schema;
};

export const pricingRuleTemplateIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'id must be a number',
    'number.integer': 'id must be an integer',
    'number.positive': 'id must be positive',
    'any.required': 'pricing rule template id is required',
  }),
});

/** For bulk delete: query param ids = comma-separated ids e.g. "1,2,3" */
export const deleteBulkPricingRuleTemplateQuerySchema = Joi.object({
  ids: Joi.string().required().messages({
    'string.base': 'ids must be a string',
    'any.required': 'ids query parameter is required',
  }),
});

export const getAllPricingRuleTemplatesQuerySchema = Joi.object({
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
  sort: Joi.string().valid('created_at:asc', 'created_at:desc', 'updated_at:asc', 'updated_at:desc', 'name:asc', 'name:desc', 'is_active:asc', 'is_active:desc', 'business_unit_id:asc', 'business_unit_id:desc', 'id:asc', 'id:desc').optional().default('created_at:desc').messages({
    'string.base': 'sort must be a string',
  }),
  business_unit_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'business_unit_id must be a number',
    'number.integer': 'business_unit_id must be an integer',
    'number.positive': 'business_unit_id must be positive',
  }),
}).options({ abortEarly: false });

const templateConfigPayloadSchema = Joi.object({
  day_of_week: Joi.string().required().messages({
    'string.base': 'day_of_week must be a string',
    'any.required': 'day_of_week is required',
  }),
  product_time_slot_id: Joi.number().integer().positive().required().messages({
    'number.base': 'product_time_slot_id must be a number',
    'number.integer': 'product_time_slot_id must be an integer',
    'number.positive': 'product_time_slot_id must be positive',
    'any.required': 'product_time_slot_id is required',
  }),
  price_card_id: Joi.number().integer().positive().required().messages({
    'number.base': 'price_card_id must be a number',
    'number.integer': 'price_card_id must be an integer',
    'number.positive': 'price_card_id must be positive',
    'any.required': 'price_card_id is required',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
});

const templateConfigurationPayloadSchema = Joi.object({
  date_from: Joi.alternatives().try(Joi.date(), Joi.string().isoDate()).required().messages({
    'any.required': 'date_from is required',
    'alternatives.match': 'date_from must be a valid date',
  }),
  date_to: Joi.alternatives().try(Joi.date(), Joi.string().isoDate()).required().messages({
    'any.required': 'date_to is required',
    'alternatives.match': 'date_to must be a valid date',
  }),
  priority_order: Joi.number().integer().positive().default(0).messages({
    'number.base': 'priority_order must be a number',
    'number.integer': 'priority_order must be an integer',
    'number.positive': 'priority_order must be positive',
  }),
  is_allow_override: Joi.boolean().default(false).messages({
    'boolean.base': 'is_allow_override must be a boolean',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  config: Joi.array().items(templateConfigPayloadSchema).optional().messages({
    'array.base': 'config must be an array',
  }),
});

export const createPricingRuleTemplateBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).required().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 1 character long',
    'string.max': 'name must not exceed 255 characters',
    'any.required': 'name is required',
    'string.empty': 'name cannot be empty',
  }),
  description: stringOrNull(1000).optional(),
  business_unit_id: Joi.number().integer().positive().required().messages({
    'number.base': 'business_unit_id must be a number',
    'number.integer': 'business_unit_id must be an integer',
    'number.positive': 'business_unit_id must be positive',
    'any.required': 'business_unit_id is required',
  }),
  product_id: Joi.number().integer().positive().required().messages({
    'number.base': 'product_id must be a number',
    'number.integer': 'product_id must be an integer',
    'number.positive': 'product_id must be positive',
    'any.required': 'product_id is required',
  }),
  sale_channel_ids: Joi.array().items(Joi.number().integer().positive()).required().messages({
    'number.base': 'sale_channel_ids must be a number',
    'number.integer': 'sale_channel_ids must be an integer',
    'number.positive': 'sale_channel_ids must be positive',
    'any.required': 'sale_channel_ids is required',
  }),
  is_active: Joi.boolean().default(true).messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  configurations: Joi.array().items(templateConfigurationPayloadSchema).optional().messages({
    'array.base': 'configurations must be an array',
  }),
  update_existing: Joi.boolean().default(false).messages({
    'boolean.base': 'update_existing must be a boolean',
  }),
}).options({ abortEarly: false });

export const updatePricingRuleTemplateBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).optional().messages({
    'string.base': 'name must be a string',
    'string.min': 'name must be at least 1 character long',
    'string.max': 'name must not exceed 255 characters',
  }),
  description: stringOrNull(1000).optional(),
  business_unit_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'business_unit_id must be a number',
    'number.integer': 'business_unit_id must be an integer',
    'number.positive': 'business_unit_id must be positive',
  }),
  product_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'product_id must be a number',
    'number.integer': 'product_id must be an integer',
    'number.positive': 'product_id must be positive',
  }),
  sale_channel_ids: Joi.array().items(Joi.number().integer().positive()).optional().messages({
    'number.base': 'sale_channel_ids must be a number',
    'number.integer': 'sale_channel_ids must be an integer',
    'number.positive': 'sale_channel_ids must be positive',
  }),
  is_active: Joi.boolean().optional().messages({
    'boolean.base': 'is_active must be a boolean',
  }),
  configurations: Joi.array().items(templateConfigurationPayloadSchema).optional().messages({
    'array.base': 'configurations must be an array',
  }),
  update_existing: Joi.boolean().optional().messages({
    'boolean.base': 'update_existing must be a boolean',
  }),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });

export const checkSchedulesBodySchema = Joi.object({
  business_unit_id: Joi.number().integer().positive().required().messages({
    'number.base': 'business_unit_id must be a number',
    'number.integer': 'business_unit_id must be an integer',
    'number.positive': 'business_unit_id must be positive',
    'any.required': 'business_unit_id is required',
  }),
  product_id: Joi.number().integer().positive().required().messages({
    'number.base': 'product_id must be a number',
    'number.integer': 'product_id must be an integer',
    'number.positive': 'product_id must be positive',
  }),
  sale_channel_ids: Joi.array().items(Joi.number().integer().positive()).required().messages({
    'number.base': 'sale_channel_ids must be a number',
    'number.integer': 'sale_channel_ids must be an integer',
    'number.positive': 'sale_channel_ids must be positive',
    'any.required': 'sale_channel_ids is required',
  }),
  configurations: Joi.array().items(templateConfigurationPayloadSchema).required().messages({
    'array.base': 'configurations must be an array',
    'any.required': 'configurations is required',
  }),
}).options({ abortEarly: false });
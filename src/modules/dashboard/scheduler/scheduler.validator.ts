import Joi from 'joi';

const uuidSchema = Joi.string().uuid({ version: 'uuidv4' }).messages({
  'string.guid': 'must be a valid UUID',
});

export const productIdParamsSchema = Joi.object({
  productId: Joi.number().integer().positive().required().messages({
    'number.base': 'productId must be a number',
    'number.integer': 'productId must be an integer',
    'number.positive': 'productId must be a positive number',
    'any.required': 'productId is required',
  }),
});

export const getSchedulesQuerySchema = Joi.object({
  business_unit_id: uuidSchema.required().messages({
    'any.required': 'business_unit_id is required',
  }),
  sale_channel_id: uuidSchema.optional().messages({
    'string.guid': 'sale_channel_id must be a valid UUID',
  }),
  date_from: Joi.date().optional().messages({
    'date.base': 'date_from must be a valid date',
  }),
  date_to: Joi.date().optional().messages({
    'date.base': 'date_to must be a valid date',
  }),
}).options({ abortEarly: false });

export const createScheduleBodySchema = Joi.object({
  business_unit_id: uuidSchema.required().messages({
    'any.required': 'business_unit_id is required',
  }),
  sale_channel_id: uuidSchema.required().messages({
    'any.required': 'sale_channel_id is required',
    'string.guid': 'sale_channel_id must be a valid UUID',
  }),
  product_id: Joi.string().required().messages({
    'string.base': 'product_id must be a string',
    'any.required': 'product_id is required',
    'string.empty': 'product_id cannot be empty',
  }),
  days_of_week: Joi.array()
    .items(Joi.string().valid('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'))
    .min(1)
    .required()
    .messages({
      'array.base': 'days_of_week must be an array',
      'array.min': 'at least one day must be selected',
      'any.required': 'days_of_week is required',
      'any.only': 'days_of_week must contain valid day codes',
    }),
  time_slots: Joi.array().items(Joi.number().integer().positive()).min(1).required().messages({
    'array.base': 'time_slots must be an array',
    'array.min': 'at least one time slot must be selected',
    'any.required': 'time_slots is required',
    'number.base': 'time slot IDs must be numbers',
    'number.integer': 'time slot IDs must be integers',
    'number.positive': 'time slot IDs must be positive numbers',
  }),
  date_from: Joi.date().required().messages({
    'date.base': 'date_from must be a valid date',
    'any.required': 'date_from is required',
  }),
  date_to: Joi.date().required().messages({
    'date.base': 'date_to must be a valid date',
    'any.required': 'date_to is required',
  }),
  pricing_rule_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'pricing_rule_id must be a number',
    'number.integer': 'pricing_rule_id must be an integer',
    'number.positive': 'pricing_rule_id must be a positive number',
  }),
}).options({ abortEarly: false });

export const getProductPriceCardQuerySchema = Joi.object({
  sale_channel_id: uuidSchema.required().messages({
    'any.required': 'sale_channel_id is required',
    'string.guid': 'sale_channel_id must be a valid UUID',
  }),
  time_slot_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'time_slot_id must be a number',
    'number.integer': 'time_slot_id must be an integer',
    'number.positive': 'time_slot_id must be a positive number',
  }),
  date: Joi.string().optional().messages({
    'string.base': 'date must be a string',
  }),
}).options({ abortEarly: false });

export const updateProductPriceCardBodySchema = Joi.object({
  sale_channel_id: uuidSchema.required().messages({
    'any.required': 'sale_channel_id is required',
    'string.guid': 'sale_channel_id must be a valid UUID',
  }),
  price_card_id: uuidSchema.required().messages({
    'any.required': 'price_card_id is required',
    'string.guid': 'price_card_id must be a valid UUID',
  }),
  time_slot_id: Joi.number().integer().positive().required().messages({
    'any.required': 'time_slot_id is required',
    'number.base': 'time_slot_id must be a number',
    'number.integer': 'time_slot_id must be an integer',
    'number.positive': 'time_slot_id must be a positive number',
  }),
  date: Joi.string().optional().messages({
    'string.base': 'date must be a string',
  }),
}).options({ abortEarly: false });

export const getSchedulesGridQuerySchema = Joi.object({
  business_unit_id: uuidSchema.required().messages({
    'any.required': 'business_unit_id is required',
  }),
  date: Joi.string().required().messages({
    'string.base': 'date must be a string',
    'any.required': 'date is required',
  }),
  sale_channel_id: uuidSchema.optional().messages({
    'string.guid': 'sale_channel_id must be a valid UUID',
  }),
}).options({ abortEarly: false });

export const getScheduleDatesQuerySchema = Joi.object({
  business_unit_id: uuidSchema.required().messages({
    'any.required': 'business_unit_id is required',
  }),
}).options({ abortEarly: false });
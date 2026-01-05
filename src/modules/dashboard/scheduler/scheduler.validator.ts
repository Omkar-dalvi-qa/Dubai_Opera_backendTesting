import Joi from 'joi';

const numberSchema = Joi.number().integer().positive().messages({
  'number.base': 'must be a number',
  'number.integer': 'must be an integer',
  'number.positive': 'must be positive',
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
  business_unit_id: numberSchema.required().messages({
    'any.required': 'business_unit_id is required',
  }),
  sale_channel_id: numberSchema.optional().messages({
    'number.base': 'sale_channel_id must be a number',
  }),
  product_id: numberSchema.optional().messages({
    'number.base': 'product_id must be a number',
  }),
  date_from: Joi.date().optional().messages({
    'date.base': 'date_from must be a valid date',
  }),
  date_to: Joi.date().optional().messages({
    'date.base': 'date_to must be a valid date',
  }),
}).options({ abortEarly: false });

export const exportSchedulesQuerySchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'business_unit_id is required',
  }),
  sale_channel_id: numberSchema.optional().messages({
    'number.base': 'sale_channel_id must be a number',
  }),
  product_id: numberSchema.optional().messages({
    'number.base': 'product_id must be a number',
  }),
  date_from: Joi.date().optional().messages({
    'date.base': 'date_from must be a valid date',
  }),
  date_to: Joi.date().optional().messages({
    'date.base': 'date_to must be a valid date',
  }),
}).options({ abortEarly: false });

export const createScheduleBodySchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'business_unit_id is required',
  }),
  sale_channel_id: numberSchema.required().messages({
    'any.required': 'sale_channel_id is required',
    'number.base': 'sale_channel_id must be a number',
  }),
  product_id: numberSchema.required().messages({
    'number.base': 'product_id must be a number',
    'any.required': 'product_id is required',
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
  time_slots: Joi.array().items(numberSchema).min(1).required().messages({
    'array.base': 'time_slots must be an array',
    'array.min': 'at least one time slot must be selected',
    'any.required': 'time_slots is required',
    'number.base': 'time slot IDs must be numbers',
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
  sale_channel_id: numberSchema.required().messages({
    'any.required': 'sale_channel_id is required',
    'number.base': 'sale_channel_id must be a number',
  }),
  time_slot_id: numberSchema.optional().messages({
    'number.base': 'time_slot_id must be a number',
  }),
  date: Joi.string().optional().messages({
    'string.base': 'date must be a string',
  }),
}).options({ abortEarly: false });

export const updateProductPriceCardBodySchema = Joi.object({
  sale_channel_id: numberSchema.required().messages({
    'any.required': 'sale_channel_id is required',
    'number.base': 'sale_channel_id must be a number',
  }),
  price_card_id: numberSchema.required().messages({
    'any.required': 'price_card_id is required',
    'number.base': 'price_card_id must be a number',
  }),
  time_slot_id: numberSchema.required().messages({
    'any.required': 'time_slot_id is required',
    'number.base': 'time_slot_id must be a number',
  }),
  date: Joi.string().optional().messages({
    'string.base': 'date must be a string',
  }),
}).options({ abortEarly: false });

export const getSchedulesGridQuerySchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'business_unit_id is required',
  }),
  date: Joi.string().required().messages({
    'string.base': 'date must be a string',
    'any.required': 'date is required',
  }),
  sale_channel_id: numberSchema.optional().messages({
    'number.base': 'sale_channel_id must be a number',
  }),
}).options({ abortEarly: false });

export const getScheduleDatesQuerySchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'business_unit_id is required',
  }),
}).options({ abortEarly: false });

export const scheduleIdParamsSchema = Joi.object({
  scheduleId: numberSchema.required().messages({
    'any.required': 'scheduleId is required',
    'number.base': 'scheduleId must be a number',
  }),
}).options({ abortEarly: false });

export const updateSchedulePriceCardBodySchema = Joi.object({
  price_card_id: numberSchema.required().messages({
    'any.required': 'price_card_id is required',
    'number.base': 'price_card_id must be a number',
  }),
  update_all_for_combination: Joi.boolean().optional().messages({
    'boolean.base': 'update_all_for_combination must be a boolean',
  }),
  business_unit_id: numberSchema.optional().messages({
    'number.base': 'business_unit_id must be a number',
  }),
  sale_channel_id: numberSchema.allow(null, '').optional().messages({
    'number.base': 'sale_channel_id must be a number',
  }),
  product_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'product_id must be a number',
    'number.integer': 'product_id must be an integer',
    'number.positive': 'product_id must be a positive number',
  }),
  days_of_week: Joi.string()
    .valid('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN')
    .optional()
    .messages({
      'string.base': 'days_of_week must be a string',
      'any.only': 'days_of_week must be one of MON, TUE, WED, THU, FRI, SAT, SUN',
    }),
  time_slot_id: numberSchema.optional().messages({
    'number.base': 'time_slot_id must be a number',
  }),
  date: Joi.string().optional().messages({
    'string.base': 'date must be a string',
  }),
  excluded_schedule_ids: Joi.array().items(Joi.number().integer().positive()).optional().messages({
    'array.base': 'excluded_schedule_ids must be an array',
    'number.base': 'Each excluded_schedule_ids item must be a number',
    'number.integer': 'Each excluded_schedule_ids item must be an integer',
    'number.positive': 'Each excluded_schedule_ids item must be a positive number',
  }),
}).options({ abortEarly: false });

export const updateScheduleStatusBodySchema = Joi.object({
  is_active: Joi.boolean().required().messages({
    'boolean.base': 'is_active must be a boolean',
    'any.required': 'is_active is required',
  }),
  update_all_for_combination: Joi.boolean().optional().messages({
    'boolean.base': 'update_all_for_combination must be a boolean',
  }),
  business_unit_id: numberSchema.optional().messages({
    'number.base': 'business_unit_id must be a number',
  }),
  sale_channel_id: numberSchema.allow(null, '').optional().messages({
    'number.base': 'sale_channel_id must be a number',
  }),
  product_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'product_id must be a number',
    'number.integer': 'product_id must be an integer',
    'number.positive': 'product_id must be a positive number',
  }),
  days_of_week: Joi.string()
    .valid('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN')
    .optional()
    .messages({
      'string.base': 'days_of_week must be a string',
      'any.only': 'days_of_week must be a valid day code',
    }),
  time_slot_id: numberSchema.optional().messages({
    'number.base': 'time_slot_id must be a number',
  }),
  price_card_id: numberSchema.allow(null, '').optional().messages({
    'number.base': 'price_card_id must be a number',
  }),
  excluded_schedule_ids: Joi.array().items(Joi.number().integer().positive()).optional().messages({
    'array.base': 'excluded_schedule_ids must be an array',
    'number.base': 'Each excluded_schedule_ids item must be a number',
    'number.integer': 'Each excluded_schedule_ids item must be an integer',
    'number.positive': 'Each excluded_schedule_ids item must be a positive number',
  }),
}).options({ abortEarly: false });

export const createScheduleWithConfigurationsBodySchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'business_unit_id is required',
  }),
  sale_channel_id: numberSchema.required().messages({
    'any.required': 'sale_channel_id is required',
    'number.base': 'sale_channel_id must be a number',
  }),
  product_id: numberSchema.required().messages({
    'number.base': 'product_id must be a number',
    'any.required': 'product_id is required',
  }),
  configurations: Joi.array()
    .items(
      Joi.object({
        date_from: Joi.date().required().messages({
          'date.base': 'date_from must be a valid date',
          'any.required': 'date_from is required',
        }),
        date_to: Joi.date().required().messages({
          'date.base': 'date_to must be a valid date',
          'any.required': 'date_to is required',
        }),
        config: Joi.array()
          .items(
            Joi.object({
              day_of_week: Joi.string()
                .valid('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN')
                .required()
                .messages({
                  'string.base': 'day_of_week must be a string',
                  'any.only': 'day_of_week must be a valid day code',
                  'any.required': 'day_of_week is required',
                }),
              time_slot_id: numberSchema.required().messages({
                'any.required': 'time_slot_id is required',
                'number.base': 'time_slot_id must be a number',
              }),
              price_card_id: numberSchema.required().messages({
                'any.required': 'price_card_id is required',
                'number.base': 'price_card_id must be a number',
              }),
            }),
          )
          .min(1)
          .required()
          .messages({
            'array.base': 'config must be an array',
            'array.min': 'at least one config entry is required',
            'any.required': 'config is required',
          }),
      }),
    )
    .min(1)
    .required()
    .messages({
      'array.base': 'configurations must be an array',
      'array.min': 'at least one configuration is required',
      'any.required': 'configurations is required',
    }),
}).options({ abortEarly: false });

export const buildDateRangeConfigurationsBodySchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'business_unit_id is required',
  }),
  sale_channel_id: numberSchema.required().messages({
    'any.required': 'sale_channel_id is required',
    'number.base': 'sale_channel_id must be a number',
  }),
  product_id: numberSchema.required().messages({
    'number.base': 'product_id must be a number',
    'any.required': 'product_id is required',
  }),
  selected_product_timeslot_ids: Joi.array().items(numberSchema).required().messages({
    'array.base': 'selected_product_timeslot_ids must be an array',
    'array.min': 'at least one product time slot must be selected',
    'any.required': 'selected_product_timeslot_ids is required',
  }),
  selected_days_of_week: Joi.array()
    .items(Joi.string().valid('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'))
    .required()
    .messages({
      'array.base': 'selected_days_of_week must be an array',
      'array.min': 'at least one day must be selected',
      'any.required': 'selected_days_of_week is required',
    }),
  config_from_date: Joi.date().required().messages({
    'date.base': 'config_from_date must be a valid date',
    'any.required': 'config_from_date is required',
  }),
  config_to_date: Joi.date().required().messages({
    'date.base': 'config_to_date must be a valid date',
    'any.required': 'config_to_date is required',
  }),
  default_price_card_id: numberSchema.required().messages({
    'any.required': 'default_price_card_id is required',
    'number.base': 'default_price_card_id must be a number',
  }),
}).options({ abortEarly: false });

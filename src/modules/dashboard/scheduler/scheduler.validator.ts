import Joi from 'joi';

const numberSchema = Joi.number().integer().positive().messages({
  'number.base': 'Must be a number',
  'number.integer': 'Must be an integer',
  'number.positive': 'Must be a positive number',
});

export const productIdParamsSchema = Joi.object({
  productId: Joi.number().integer().positive().required().messages({
    'number.base': 'Product ID must be a number',
    'number.integer': 'Product ID must be an integer',
    'number.positive': 'Product ID must be a positive number',
    'any.required': 'Product ID is required',
  }),
});

export const getSchedulesQuerySchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'Business unit ID is required',
  }),
  sale_channel_id: numberSchema.optional().messages({
    'number.base': 'Sale channel ID must be a number',
  }),
  product_id: numberSchema.optional().messages({
    'number.base': 'Product ID must be a number',
  }),
  date_from: Joi.date().optional().messages({
    'date.base': 'Date from must be a valid date',
  }),
  date_to: Joi.date().optional().messages({
    'date.base': 'Date to must be a valid date',
  }),
}).options({ abortEarly: false });

export const exportSchedulesQuerySchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'Business unit ID is required',
  }),
  sale_channel_id: numberSchema.optional().messages({
    'number.base': 'Sale channel ID must be a number',
  }),
  product_id: numberSchema.optional().messages({
    'number.base': 'Product ID must be a number',
  }),
  date_from: Joi.date().optional().messages({
    'date.base': 'Date from must be a valid date',
  }),
  date_to: Joi.date().optional().messages({
    'date.base': 'Date to must be a valid date',
  }),
}).options({ abortEarly: false });

export const createScheduleBodySchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'Business unit ID is required',
  }),
  sale_channel_id: numberSchema.required().messages({
    'any.required': 'Sale channel ID is required',
    'number.base': 'Sale channel ID must be a number',
  }),
  product_id: numberSchema.required().messages({
    'number.base': 'Product ID must be a number',
    'any.required': 'Product ID is required',
  }),
  days_of_week: Joi.array()
    .items(Joi.string().valid('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'))
    .min(1)
    .required()
    .messages({
      'array.base': 'Days of week must be an array',
      'array.min': 'At least one day must be selected',
      'any.required': 'Days of week is required',
      'any.only': 'Days of week must contain valid day codes',
    }),
  time_slots: Joi.array().items(numberSchema).min(1).required().messages({
    'array.base': 'Time slots must be an array',
    'array.min': 'At least one time slot must be selected',
    'any.required': 'Time slots is required',
    'number.base': 'Time slot IDs must be numbers',
  }),
  date_from: Joi.date().required().messages({
    'date.base': 'Date from must be a valid date',
    'any.required': 'Date from is required',
  }),
  date_to: Joi.date().required().messages({
    'date.base': 'Date to must be a valid date',
    'any.required': 'Date to is required',
  }),
  pricing_rule_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Pricing rule ID must be a number',
    'number.integer': 'Pricing rule ID must be an integer',
    'number.positive': 'Pricing rule ID must be a positive number',
  }),
}).options({ abortEarly: false });

export const getProductPriceCardQuerySchema = Joi.object({
  sale_channel_id: numberSchema.required().messages({
    'any.required': 'Sale channel ID is required',
    'number.base': 'Sale channel ID must be a number',
  }),
  time_slot_id: numberSchema.optional().messages({
    'number.base': 'Time slot ID must be a number',
  }),
  date: Joi.string().optional().messages({
    'string.base': 'Date must be a string',
  }),
}).options({ abortEarly: false });

export const updateProductPriceCardBodySchema = Joi.object({
  sale_channel_id: numberSchema.required().messages({
    'any.required': 'Sale channel ID is required',
    'number.base': 'Sale channel ID must be a number',
  }),
  price_card_id: numberSchema.required().messages({
    'any.required': 'Price card ID is required',
    'number.base': 'Price card ID must be a number',
  }),
  time_slot_id: numberSchema.required().messages({
    'any.required': 'Time slot ID is required',
    'number.base': 'Time slot ID must be a number',
  }),
  date: Joi.string().optional().messages({
    'string.base': 'Date must be a string',
  }),
}).options({ abortEarly: false });

export const getSchedulesGridQuerySchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'Business unit ID is required',
  }),
  date: Joi.string().required().messages({
    'string.base': 'Date must be a string',
    'any.required': 'Date is required',
  }),
  sale_channel_id: numberSchema.optional().messages({
    'number.base': 'Sale channel ID must be a number',
  }),
}).options({ abortEarly: false });

export const getScheduleDatesQuerySchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'Business unit ID is required',
  }),
}).options({ abortEarly: false });

export const scheduleIdParamsSchema = Joi.object({
  scheduleId: numberSchema.required().messages({
    'any.required': 'Schedule ID is required',
    'number.base': 'Schedule ID must be a number',
  }),
}).options({ abortEarly: false });

export const updateSchedulePriceCardBodySchema = Joi.object({
  price_card_id: numberSchema.required().messages({
    'any.required': 'Price card ID is required',
    'number.base': 'Price card ID must be a number',
  }),
  update_all_for_combination: Joi.boolean().optional().messages({
    'boolean.base': 'Update all for combination must be true or false',
  }),
  business_unit_id: numberSchema.optional().messages({
    'number.base': 'Business unit ID must be a number',
  }),
  sale_channel_id: numberSchema.allow(null, '').optional().messages({
    'number.base': 'Sale channel ID must be a number',
  }),
  product_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Product ID must be a number',
    'number.integer': 'Product ID must be an integer',
    'number.positive': 'Product ID must be a positive number',
  }),
  days_of_week: Joi.string()
    .valid('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN')
    .optional()
    .messages({
      'string.base': 'Days of week must be a string',
      'any.only': 'Days of week must be one of: MON, TUE, WED, THU, FRI, SAT, SUN',
    }),
  time_slot_id: numberSchema.optional().messages({
    'number.base': 'Time slot ID must be a number',
  }),
  date: Joi.string().optional().messages({
    'string.base': 'Date must be a string',
  }),
  excluded_schedule_ids: Joi.array().items(Joi.number().integer().positive()).optional().messages({
    'array.base': 'Excluded schedule IDs must be an array',
    'number.base': 'Each excluded schedule ID must be a number',
    'number.integer': 'Each excluded schedule ID must be an integer',
    'number.positive': 'Each excluded schedule ID must be a positive number',
  }),
}).options({ abortEarly: false });

export const updateScheduleStatusBodySchema = Joi.object({
  is_active: Joi.boolean().required().messages({
    'boolean.base': 'Active status must be true or false',
    'any.required': 'Active status is required',
  }),
  update_all_for_combination: Joi.boolean().optional().messages({
    'boolean.base': 'Update all for combination must be true or false',
  }),
  business_unit_id: numberSchema.optional().messages({
    'number.base': 'Business unit ID must be a number',
  }),
  sale_channel_id: numberSchema.allow(null, '').optional().messages({
    'number.base': 'Sale channel ID must be a number',
  }),
  product_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Product ID must be a number',
    'number.integer': 'Product ID must be an integer',
    'number.positive': 'Product ID must be a positive number',
  }),
  days_of_week: Joi.string()
    .valid('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN')
    .optional()
    .messages({
      'string.base': 'Days of week must be a string',
      'any.only': 'Days of week must be a valid day code',
    }),
  time_slot_id: numberSchema.optional().messages({
    'number.base': 'Time slot ID must be a number',
  }),
  price_card_id: numberSchema.allow(null, '').optional().messages({
    'number.base': 'Price card ID must be a number',
  }),
  excluded_schedule_ids: Joi.array().items(Joi.number().integer().positive()).optional().messages({
    'array.base': 'Excluded schedule IDs must be an array',
    'number.base': 'Each excluded schedule ID must be a number',
    'number.integer': 'Each excluded schedule ID must be an integer',
    'number.positive': 'Each excluded schedule ID must be a positive number',
  }),
}).options({ abortEarly: false });

export const createScheduleWithConfigurationsBodySchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'Business unit ID is required',
  }),
  sale_channel_id: numberSchema.required().messages({
    'any.required': 'Sale channel ID is required',
    'number.base': 'Sale channel ID must be a number',
  }),
  product_id: numberSchema.required().messages({
    'number.base': 'Product ID must be a number',
    'any.required': 'Product ID is required',
  }),
  configurations: Joi.array()
    .items(
      Joi.object({
        date_from: Joi.date().required().messages({
          'date.base': 'Date from must be a valid date',
          'any.required': 'Date from is required',
        }),
        date_to: Joi.date().required().messages({
          'date.base': 'Date to must be a valid date',
          'any.required': 'Date to is required',
        }),
        config: Joi.array()
          .items(
            Joi.object({
              day_of_week: Joi.string()
                .valid('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN')
                .required()
                .messages({
                  'string.base': 'Day of week must be a string',
                  'any.only': 'Day of week must be a valid day code',
                  'any.required': 'Day of week is required',
                }),
              time_slot_id: numberSchema.required().messages({
                'any.required': 'Time slot ID is required',
                'number.base': 'Time slot ID must be a number',
              }),
              price_card_id: numberSchema.required().messages({
                'any.required': 'Price card ID is required',
                'number.base': 'Price card ID must be a number',
              }),
            }),
          )
          .min(1)
          .required()
          .messages({
            'array.base': 'Config must be an array',
            'array.min': 'At least one config entry is required',
            'any.required': 'Config is required',
          }),
      }),
    )
    .min(1)
    .required()
    .messages({
      'array.base': 'Configurations must be an array',
      'array.min': 'At least one configuration is required',
      'any.required': 'Configurations is required',
    }),
}).options({ abortEarly: false });

export const buildDateRangeConfigurationsBodySchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'Business unit ID is required',
  }),
  sale_channel_id: numberSchema.required().messages({
    'any.required': 'Sale channel ID is required',
    'number.base': 'Sale channel ID must be a number',
  }),
  product_id: numberSchema.required().messages({
    'number.base': 'Product ID must be a number',
    'any.required': 'Product ID is required',
  }),
  selected_product_timeslot_ids: Joi.array().items(numberSchema).required().messages({
    'array.base': 'Selected product time slots must be an array',
    'array.min': 'At least one product time slot must be selected',
    'any.required': 'Selected product time slots is required',
  }),
  selected_days_of_week: Joi.array()
    .items(Joi.string().valid('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'))
    .required()
    .messages({
      'array.base': 'Selected days of week must be an array',
      'array.min': 'At least one day must be selected',
      'any.required': 'Selected days of week is required',
    }),
  config_from_date: Joi.date().required().messages({
    'date.base': 'Config from date must be a valid date',
    'any.required': 'Config from date is required',
  }),
  config_to_date: Joi.date().required().messages({
    'date.base': 'Config to date must be a valid date',
    'any.required': 'Config to date is required',
  }),
  default_price_card_id: numberSchema.required().messages({
    'any.required': 'Default price card ID is required',
    'number.base': 'Default price card ID must be a number',
  }),
}).options({ abortEarly: false });

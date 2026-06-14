import Joi from "joi";


export const getSeatLayoutPublicParamsSchema = Joi.object({
    layout_chart_id: Joi.string().trim().min(8).max(80).required().messages({
      'string.base': 'layout_chart_id must be a string',
      'any.required': 'layout_chart_id is required',
    }),
    event_config_id: Joi.number().integer().positive().required().messages({
      'number.base': 'event_config_id must be a number',
      'any.required': 'event_config_id is required',
    }),
  }).options({ abortEarly: false });


  export const seatLayoutSocketPolicyParamsSchema = Joi.object({
    business_unit_id: Joi.number().integer().positive().required().messages({
      'number.base': 'Business unit ID must be a number',
      'number.integer': 'Business unit ID must be an integer',
      'number.positive': 'Business unit ID must be a positive number',
    }),
  });
  
  export const seatLayoutSocketPolicyQuerySchema = Joi.object({
    sale_channel_id: Joi.number().integer().positive().optional().messages({
      'number.base': 'sale_channel_id must be a number',
      'number.integer': 'sale_channel_id must be an integer',
      'number.positive': 'sale_channel_id must be positive',
    }),
  }).options({ abortEarly: false });


  export const getSeatPriceBodySchema = Joi.object({
    price_card_id: Joi.number().integer().positive().required().messages({
      'any.required': 'Price card ID is required',
      'number.base': 'Price card ID must be a number',
      'number.integer': 'Price card ID must be an integer',
      'number.positive': 'Price card ID must be a positive number',
    }),
    ticket_class_id: Joi.number().integer().positive().required().messages({
      'any.required': 'Ticket class ID is required',
      'number.base': 'Ticket class ID must be a number',
      'number.integer': 'Ticket class ID must be an integer',
      'number.positive': 'Ticket class ID must be a positive number',
    }),
  }).options({ abortEarly: false });

  export const getSeatLayoutByScheduleParamsSchema = Joi.object({
    schedule_id: Joi.number().integer().positive().required().messages({
      'number.base': 'Schedule ID must be a number',
      'number.integer': 'Schedule ID must be an integer',
      'number.positive': 'Schedule ID must be a positive number',
    }),
  }).options({ abortEarly: false });
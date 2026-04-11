import Joi from 'joi';

const ymd = Joi.string()
  .pattern(/^\d{4}-\d{2}-\d{2}$/)
  .required()
  .messages({
    'string.pattern.base': 'Date must be YYYY-MM-DD',
  });

export const getEventSchedulerEventsQuerySchema = Joi.object({
  business_unit_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Business unit ID must be a number',
    'number.integer': 'Business unit ID must be an integer',
    'number.positive': 'Business unit ID must be a positive number',
    'any.required': 'Business unit ID is required',
  }),
}).options({ abortEarly: false });

export const getEventSchedulerConfigsQuerySchema = Joi.object({
  business_unit_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Business unit ID must be a number',
    'number.integer': 'Business unit ID must be an integer',
    'number.positive': 'Business unit ID must be a positive number',
    'any.required': 'Business unit ID is required',
  }),
  start_date: ymd,
  end_date: ymd,
  screen_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Screen ID must be a number',
    'number.integer': 'Screen ID must be an integer',
    'number.positive': 'Screen ID must be a positive number',
    'any.required': 'Screen ID is required',
  }),
}).options({ abortEarly: false });

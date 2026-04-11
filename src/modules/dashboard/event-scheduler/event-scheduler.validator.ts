import Joi from 'joi';

export const getEventSchedulerEventsQuerySchema = Joi.object({
  business_unit_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Business unit ID must be a number',
    'number.integer': 'Business unit ID must be an integer',
    'number.positive': 'Business unit ID must be a positive number',
    'any.required': 'Business unit ID is required',
  }),
}).options({ abortEarly: false });

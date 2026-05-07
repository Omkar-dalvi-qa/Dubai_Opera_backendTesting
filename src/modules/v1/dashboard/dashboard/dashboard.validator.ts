import Joi from 'joi';


export const getDashboardDataQuerySchema = Joi.object({
  active_bu_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Active Business unit ID must be a number',
    'number.integer': 'Active Business unit ID must be an integer',
    'number.positive': 'Active Business unit ID must be a positive number',
  }),
  business_unit_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Business unit ID must be a number',
    'number.integer': 'Business unit ID must be an integer',
    'number.positive': 'Business unit ID must be a positive number',
  }),
  location_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Location ID must be a number',
    'number.integer': 'Location ID must be an integer',
    'number.positive': 'Location ID must be a positive number',
  }),
  sub_location_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Sub-location ID must be a number',
    'number.integer': 'Sub-location ID must be an integer',
    'number.positive': 'Sub-location ID must be a positive number',
  }),
  sale_channel_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Sale channel ID must be a number',
    'number.integer': 'Sale channel ID must be an integer',
    'number.positive': 'Sale channel ID must be a positive number',
  }),
  date_range: Joi.string().valid('today', 'yesterday', 'this_week', 'last_week', 'this_month', 'last_month', 'custom'),
  min_date: Joi.date().optional(),
  max_date: Joi.date().optional(),
});
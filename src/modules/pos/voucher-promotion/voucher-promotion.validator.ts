import Joi from 'joi';

export const getOffersParamsSchema = Joi.object({
  reservation_id: Joi.number().integer().positive().required().messages({
    'any.required': 'reservation_id is required',
    'number.base': 'reservation_id must be a number',
    'number.integer': 'reservation_id must be an integer',
    'number.positive': 'reservation_id must be positive',
  }),
});

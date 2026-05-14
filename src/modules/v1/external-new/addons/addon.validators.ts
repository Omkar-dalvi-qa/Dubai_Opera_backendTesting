import Joi from 'joi';

/** Params for GET /addons/list/:reservation_id */
export const reservationIdParamsSchema = Joi.object({
  reservation_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Reservation ID is required',
    'number.base': 'Reservation ID must be a number',
    'number.integer': 'Reservation ID must be an integer',
    'number.positive': 'Reservation ID must be a positive number',
  }),
}).options({ abortEarly: false });

import Joi from 'joi';

/** Params for GET /addons/list/:reservation_id */
export const reservationIdParamsSchema = Joi.object({
  reservation_id: Joi.string().uuid({ version: ['uuidv4', 'uuidv7'] }).required().messages({ 'string.guid': 'reservation_id must be a valid UUID', 'any.required': 'reservation_id is required' }),
}).options({ abortEarly: false });

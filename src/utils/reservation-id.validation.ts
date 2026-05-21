import Joi from 'joi';

/** Canonical reservation PK (UUID v7 from DB; accepts v4 for transitional rows). */
export const reservationIdSchema = Joi.string()
  .uuid({ version: ['uuidv4', 'uuidv7'] })
  .required()
  .messages({
    'string.guid': 'reservation_id must be a valid UUID',
    'any.required': 'reservation_id is required',
  });

export const reservationIdOptionalSchema = Joi.string()
  .uuid({ version: ['uuidv4', 'uuidv7'] })
  .optional()
  .messages({
    'string.guid': 'reservation_id must be a valid UUID',
  });

export const reservationIdParamsSchema = Joi.object({
  reservation_id: reservationIdSchema,
});

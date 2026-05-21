import Joi from 'joi';

export const customerIdSchema = Joi.string()
  .uuid({ version: ['uuidv4', 'uuidv7'] })
  .required()
  .messages({
    'string.guid': 'customer_id must be a valid UUID',
    'any.required': 'customer_id is required',
  });

export const customerIdOptionalSchema = Joi.string()
  .uuid({ version: ['uuidv4', 'uuidv7'] })
  .optional()
  .messages({
    'string.guid': 'customer_id must be a valid UUID',
  });

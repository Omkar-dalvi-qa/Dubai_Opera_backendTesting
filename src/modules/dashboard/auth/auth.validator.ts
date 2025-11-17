import Joi from 'joi';

export const loginBodySchema = Joi.object({
  username: Joi.string().min(3).max(255).required().messages({
    'string.base': 'username must be a string',
    'string.min': 'username must be at least 3 characters long',
    'string.max': 'username must not exceed 255 characters',
    'any.required': 'username is required',
    'string.empty': 'username cannot be empty',
  }),
  password: Joi.string().min(8).max(128).required().messages({
    'string.base': 'password must be a string',
    'string.min': 'password must be at least 8 characters long',
    'string.max': 'password must not exceed 128 characters',
    'any.required': 'password is required',
    'string.empty': 'password cannot be empty',
  }),
}).options({ abortEarly: false });


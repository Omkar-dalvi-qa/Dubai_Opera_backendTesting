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

export const forgotPasswordBodySchema = Joi.object({
  email_or_username: Joi.string().min(3).max(255).required().messages({
    'string.base': 'email_or_username must be a string',
    'string.min': 'email_or_username must be at least 3 characters long',
    'string.max': 'email_or_username must not exceed 255 characters',
    'any.required': 'email_or_username is required',
    'string.empty': 'email_or_username cannot be empty',
  }),
}).options({ abortEarly: false });

export const resetPasswordBodySchema = Joi.object({
  token: Joi.string().uuid().required().messages({
    'string.base': 'token must be a string',
    'string.guid': 'token must be a valid UUID',
    'any.required': 'token is required',
    'string.empty': 'token cannot be empty',
  }),
  password: Joi.string().min(8).max(128).required().messages({
    'string.base': 'password must be a string',
    'string.min': 'password must be at least 8 characters long',
    'string.max': 'password must not exceed 128 characters',
    'any.required': 'password is required',
    'string.empty': 'password cannot be empty',
  }),
}).options({ abortEarly: false });


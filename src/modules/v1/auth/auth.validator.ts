import Joi from 'joi';

export const loginBodySchema = Joi.object({
  username: Joi.string().min(3).max(255).required().messages({
    'string.base': 'Username must be a string',
    'string.min': 'Username must be at least 3 characters long',
    'string.max': 'Username must not exceed 255 characters',
    'any.required': 'Username is required',
    'string.empty': 'Username cannot be empty',
  }),
  password: Joi.string().min(8).max(128).required().messages({
    'string.base': 'Password must be a string',
    'string.min': 'Password must be at least 8 characters long',
    'string.max': 'Password must not exceed 128 characters',
    'any.required': 'Password is required',
    'string.empty': 'Password cannot be empty',
  }),
}).options({ abortEarly: false });

export const forgotPasswordBodySchema = Joi.object({
  email_or_username: Joi.string().min(3).max(255).required().messages({
    'string.base': 'Email or username must be a string',
    'string.min': 'Email or username must be at least 3 characters long',
    'string.max': 'Email or username must not exceed 255 characters',
    'any.required': 'Email or username is required',
    'string.empty': 'Email or username cannot be empty',
  }),
}).options({ abortEarly: false });

export const resetPasswordBodySchema = Joi.object({
  token: Joi.string().uuid().required().messages({
    'string.base': 'Token must be a string',
    'string.guid': 'Token must be a valid UUID',
    'any.required': 'Token is required',
    'string.empty': 'Token cannot be empty',
  }),
  password: Joi.string().min(8).max(128).required().messages({
    'string.base': 'Password must be a string',
    'string.min': 'Password must be at least 8 characters long',
    'string.max': 'Password must not exceed 128 characters',
    'any.required': 'Password is required',
    'string.empty': 'Password cannot be empty',
  }),
}).options({ abortEarly: false });


import Joi from 'joi';

export const getLatestVersionQuerySchema = Joi.object({
  platform: Joi.string()
    .valid('ANDROID', 'WINDOWS')
    .required()
    .messages({
      'string.base': 'platform must be a string',
      'any.only': 'platform must be either ANDROID or WINDOWS',
      'any.required': 'platform is required',
    }),
});


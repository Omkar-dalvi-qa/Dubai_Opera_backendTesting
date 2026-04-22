import Joi from 'joi';

export const getLatestVersionQuerySchema = Joi.object({
  platform: Joi.string()
    .valid('ANDROID', 'WINDOWS')
    .required()
    .messages({
      'string.base': 'Platform must be a string',
      'any.only': 'Platform must be either ANDROID or WINDOWS',
      'any.required': 'Platform is required',
    }),
});


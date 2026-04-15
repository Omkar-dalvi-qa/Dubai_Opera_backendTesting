import Joi from 'joi';

const langValues = ['en', 'ar', 'fr', 'de', 'ru', 'tr', 'zh-hans'] as const;

export const emaarPassAuthorizeUrlQuerySchema = Joi.object({
  redirect_uri: Joi.string()
    .uri({ scheme: ['http', 'https'] })
    .required(),
  state: Joi.string().max(4096).optional().allow(''),
  lang: Joi.string()
    .valid(...langValues)
    .optional()
    .default('en'),
}).options({ abortEarly: false });

export const emaarPassTokenExchangeBodySchema = Joi.object({
  code: Joi.string().min(8).max(2048).required(),
  redirect_uri: Joi.string()
    .uri({ scheme: ['http', 'https'] })
    .required(),
  state: Joi.string().max(4096).optional().allow(''),
  terminal_code: Joi.string().max(255).optional().allow(''),
}).options({ abortEarly: false });

export const emaarPassRefreshBodySchema = Joi.object({
  refresh_token: Joi.string().min(8).max(4096).required(),
}).options({ abortEarly: false });

export const emaarPassProfileBodySchema = Joi.object({
  access_token: Joi.string().min(8).max(8192).required(),
}).options({ abortEarly: false });

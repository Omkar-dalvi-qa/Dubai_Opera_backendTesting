import Joi from 'joi';

export const internalDataPaginationQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).optional(),
  limit: Joi.number().integer().min(1).max(500).optional(),
}).options({ abortEarly: false, stripUnknown: true });

export const internalDataBookingsQuerySchema = Joi.object({
  start_date: Joi.string().trim().min(1).optional(),
  end_date: Joi.string().trim().min(1).optional(),
  page: Joi.number().integer().min(1).optional(),
  limit: Joi.number().integer().min(1).max(500).optional(),
}).options({ abortEarly: false, stripUnknown: true });

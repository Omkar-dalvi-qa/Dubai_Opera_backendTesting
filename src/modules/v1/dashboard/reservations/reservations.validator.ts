import Joi from 'joi';

const idListSchema = Joi.alternatives()
  .try(
    Joi.number().integer().positive(),
    Joi.string().pattern(/^\d+(,\d+)*$/),
  )
  .optional();

export const getOpenReservationsQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  search: Joi.string().allow('').default(''),
  is_all: Joi.boolean().default(false),
  sort: Joi.string().allow('').optional(),
  sale_channel_id: idListSchema,
  external_distributor_id: idListSchema,
}).options({ abortEarly: false });

export const deactivateReservationsBodySchema = Joi.object({
  ids: Joi.array().items(Joi.string().trim().min(1).max(36)).min(1).required(),
}).options({ abortEarly: false, stripUnknown: true });

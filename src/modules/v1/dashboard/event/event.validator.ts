import Joi from 'joi';

const ymd = Joi.string()
  .pattern(/^\d{4}-\d{2}-\d{2}$/)
  .required()
  .messages({
    'string.pattern.base': 'Date must be YYYY-MM-DD',
  });

export const eventSchedulerBlocksQuerySchema = Joi.object({
  start_date: ymd,
  end_date: ymd,
  business_unit_id: Joi.number().integer().positive().required(),
  screen_id: Joi.number().integer().positive().required(),
}).options({ abortEarly: false });

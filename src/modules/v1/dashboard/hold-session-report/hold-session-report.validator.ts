import Joi from 'joi';

const idListSchema = Joi.alternatives()
  .try(
    Joi.number().integer().positive(),
    Joi.string().pattern(/^\d+(,\d+)*$/),
  )
  .optional();

export const getHoldSessionReportQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  search: Joi.string().allow('').default(''),
  is_all: Joi.string().valid('true', 'false').default('false'),
  sort: Joi.string()
    .valid(
      'id:asc',
      'id:desc',
      'order_number:asc',
      'order_number:desc',
      'terminal:asc',
      'terminal:desc',
      'pos_user:asc',
      'pos_user:desc',
      'customer_name:asc',
      'customer_name:desc',
      'email:asc',
      'email:desc',
      'phone:asc',
      'phone:desc',
      'created_at:asc',
      'created_at:desc',
      'expires_at:asc',
      'expires_at:desc',
      'hold_count:asc',
      'hold_count:desc',
      'sub_total:asc',
      'sub_total:desc',
      'discount_amount:asc',
      'discount_amount:desc',
      'tax_amount:asc',
      'tax_amount:desc',
      'grand_total:asc',
      'grand_total:desc',
      'source:asc',
      'source:desc',
    )
    .default('created_at:desc'),
  user_id: idListSchema,
  terminal_id: idListSchema,
  created_at_min: Joi.date().optional(),
  created_at_max: Joi.date().optional(),
});

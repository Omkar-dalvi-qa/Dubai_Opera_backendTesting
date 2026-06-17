import Joi from 'joi';

export const transactionOrderNumberParamsSchema = Joi.object({
  order_number: Joi.string().trim().min(1).required().messages({
    'string.base': 'Order number must be a string',
    'string.empty': 'Order number is required',
    'any.required': 'Order number is required',
  }),
});

export const partialCancelBodySchema = Joi.object({
  reservation_item_ids: Joi.array()
    .items(
      Joi.number().integer().positive().required().messages({
        'number.base': 'Reservation item ID must be a number',
        'number.integer': 'Reservation item ID must be an integer',
        'number.positive': 'Reservation item ID must be a positive number',
      }),
    )
    .min(1)
    .required()
    .messages({
      'array.base': 'reservation_item_ids must be an array',
      'array.min': 'reservation_item_ids must contain at least one item',
      'any.required': 'reservation_item_ids is required',
    }),
}).required();

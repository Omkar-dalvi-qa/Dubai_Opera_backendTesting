import Joi from "joi";

    export const getAllCashCardsQuerySchema = Joi.object({
    card_mode: Joi.string().valid('new', 'recharge').optional().messages({
      'any.only': 'card_mode must be either "new" or "recharge"',
    }),
    status: Joi.string().valid('DRAFT', 'PUBLISHED', 'ARCHIVED').optional(),
    /** When set, return only this product (must be allowed for the distributor). */
    product_id: Joi.number().integer().positive().optional().messages({
      'number.base': 'product_id must be a number',
      'number.integer': 'product_id must be an integer',
      'number.positive': 'product_id must be a positive number',
    }),
  });

  export const getUserCashCardsQuerySchema = Joi.object({
    mobile: Joi.string().trim().required().messages({
      'any.required': 'mobile is required',
      'string.empty': 'mobile is required',
    }),
    email: Joi.string().trim().optional(),
    is_active: Joi.boolean().optional(),
  }).options({ abortEarly: false });

  export const verifyCashCardPinExternalBodySchema = Joi.object({
    reservation_id: Joi.number().integer().positive().required().messages({
      'number.base': 'reservation_id must be a number',
      'number.integer': 'reservation_id must be an integer',
      'number.positive': 'reservation_id must be a positive number',
    }),
    pin_code: Joi.string()
      .pattern(/^\d{4}$/)
      .required()
      .messages({
        'string.pattern.base': 'pin_code must be a 4 digit number',
      }),
    card_id: Joi.number().integer().positive().optional().messages({
      'number.base': 'card_id must be a number',
      'number.integer': 'card_id must be an integer',
      'number.positive': 'card_id must be a positive number',
    }),
    card_number: Joi.string().trim().optional(),
  })
    .custom((value, helpers) => {
      const hasId = value.card_id != null && Number(value.card_id) > 0;
      const hasNum = String(value.card_number ?? '').trim().length > 0;
      if (!hasId && !hasNum) {
        return helpers.message({ custom: 'card_id or card_number is required' });
      }
      return value;
    })
    .options({ abortEarly: false });

    export const removeGiftCardBodySchema = Joi.object({
        reservation_id: Joi.number().integer().positive().required().messages({
            'number.base': 'reservation_id must be a number',
            'number.integer': 'reservation_id must be an integer',
            'number.positive': 'reservation_id must be a positive number',
          }),
        card_id: Joi.number().integer().positive().required().messages({
            'number.base': 'card_id must be a number',
            'number.integer': 'card_id must be an integer',
            'number.positive': 'card_id must be a positive number',
          }),
      }).options({ abortEarly: false });

      export const cashCardReserveBodySchema = Joi.object({
        reservation_id: Joi.number().integer().positive().optional().messages({
          'number.base': 'Reservation ID must be a number',
          'number.integer': 'Reservation ID must be an integer',
          'number.positive': 'Reservation ID must be a positive number',
        }),
        customer_name: Joi.string().allow('').required().messages({
          'any.required': 'Customer name is required',
          'string.base': 'Customer name must be a string',
        }),
        email: Joi.string().email().allow('').required().messages({
          'any.required': 'Email is required',
          'string.email': 'Email must be a valid email address',
        }),
        phone: Joi.string().allow('').required().messages({
          'any.required': 'Phone is required',
          'string.base': 'Phone must be a string',
        }),
        expiry_time: Joi.date().iso().optional().allow(null, '').messages({
          'date.format': 'Expiry time must be a valid ISO date',
        }),
        items: Joi.array()
          .items(
            Joi.object({
              product_id: Joi.number().integer().positive().required().messages({
                'any.required': 'Product ID is required',
                'number.base': 'Product ID must be a number',
                'number.integer': 'Product ID must be an integer',
                'number.positive': 'Product ID must be a positive number',
              }),
              quantity: Joi.number().integer().min(1).required().messages({
                'any.required': 'Quantity is required',
                'number.base': 'Quantity must be a number',
                'number.integer': 'Quantity must be an integer',
                'number.min': 'Quantity must be at least 1',
              }),
            }),
          )
          .min(1)
          .required()
          .messages({
            'any.required': 'Items are required',
            'array.min': 'Items must contain at least one item',
          }),
      }).options({ abortEarly: false });
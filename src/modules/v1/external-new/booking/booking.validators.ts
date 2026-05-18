import Joi from 'joi';

export const reserveBodySchema = Joi.object({
  reservation_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Reservation ID must be a number',
    'number.integer': 'Reservation ID must be an integer',
    'number.positive': 'Reservation ID must be a positive number',
  }),
  customer_name: Joi.string().allow(null, '').required().messages({
    'any.required': 'Customer name is required',
    'string.base': 'Customer name must be a string',
    'string.empty': 'Customer name is required',
  }),
  email: Joi.string().email().allow(null, '').required().messages({
    'any.required': 'Email is required',
    'string.email': 'Email must be a valid email address',
    'string.empty': 'Email is required',
  }),
  phone: Joi.string().allow(null, '').required().messages({
    'any.required': 'Phone is required',
    'string.base': 'Phone must be a string',
    'string.empty': 'Phone is required',
  }),
  voucher: Joi.object({
    voucher_code: Joi.string().allow(null, '').required().messages({
      'any.required': 'Voucher code is required',
      'string.base': 'Voucher code must be a string',
      'string.empty': 'Voucher code is required',
    }),
    card_number: Joi.string().allow(null, '').optional(),
  }).optional(),
  items: Joi.array()
    .items(
      Joi.object({
        product_id: Joi.number().integer().positive().required().messages({
          'any.required': 'Product ID is required',
          'number.base': 'Product ID must be a number',
          'number.integer': 'Product ID must be an integer',
          'number.positive': 'Product ID must be a positive number',
        }),
        schedule_id: Joi.number().integer().positive().required().messages({
          'any.required': 'Schedule ID is required',
          'number.base': 'Schedule ID must be a number',
          'number.integer': 'Schedule ID must be an integer',
          'number.positive': 'Schedule ID must be a positive number',
        }),
        ticket_class_id: Joi.number().integer().positive().required().messages({
          'any.required': 'Ticket class ID is required',
          'number.base': 'Ticket class ID must be a number',
          'number.integer': 'Ticket class ID must be an integer',
          'number.positive': 'Ticket class ID must be a positive number',
        }),
        ticket_type_id: Joi.number().integer().positive().required().messages({
          'any.required': 'Ticket type ID is required',
          'number.base': 'Ticket type ID must be a number',
          'number.integer': 'Ticket type ID must be an integer',
          'number.positive': 'Ticket type ID must be a positive number',
        }),
        quantity: Joi.number().integer().min(1).required().messages({
          'any.required': 'Quantity is required',
          'number.base': 'Quantity must be a number',
          'number.integer': 'Quantity must be an integer',
          'number.min': 'Quantity must be at least 1',
        }),
        is_deleted: Joi.boolean().optional(),
        selected_addons: Joi.array()
          .items(
            Joi.object({
              id: Joi.number().integer().positive().required(),
              quantity: Joi.number().integer().min(1).required(),
            }),
          )
          .optional(),
        addons: Joi.array()
          .items(
            Joi.object({
              id: Joi.number().integer().positive().required(),
              quantity: Joi.number().integer().min(1).required(),
            }),
          )
          .optional(),
      }),
    )
    .min(1)
    .required()
    .messages({
      'any.required': 'Items are required',
      'array.min': 'Items must contain at least one item',
    }),
  selected_seats: Joi.array()
    .items(
      Joi.object({
        seat_id: Joi.number().integer().positive().optional(),
        seatId: Joi.number().integer().positive().optional(),
        sl_row_num: Joi.alternatives().try(Joi.number(), Joi.string()).optional(),
        row: Joi.alternatives().try(Joi.number(), Joi.string()).optional(),
        seat_row: Joi.string().optional(),
        sl_col_num: Joi.alternatives().try(Joi.number(), Joi.string()).optional(),
        col: Joi.alternatives().try(Joi.number(), Joi.string()).optional(),
        sl_seat_name: Joi.string().optional(),
        seat_number: Joi.string().optional(),
        label: Joi.string().optional(),
        seat_chart_id: Joi.string().allow('', null).optional(),
        chart_id: Joi.string().allow('', null).optional(),
        sl_zone_name: Joi.string().allow('', null).optional(),
        zone_name: Joi.string().allow('', null).optional(),
        seat_zone: Joi.string().allow('', null).optional(),
        zone_id: Joi.string().allow('', null).optional(),
        zoneId: Joi.string().allow('', null).optional(),
        seat_class_id: Joi.number().integer().positive().optional(),
        ticket_class_id: Joi.number().integer().positive().optional(),
        ticket_class: Joi.object({
          id: Joi.number().integer().positive().optional(),
        })
          .optional()
          .unknown(true),
      }).unknown(true),
    )
    .optional(),
}).options({ abortEarly: false });

export const reserveNewBodySchema = Joi.object({
  reservation_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Reservation ID must be a number',
    'number.integer': 'Reservation ID must be an integer',
    'number.positive': 'Reservation ID must be a positive number',
  }),
  customer_name: Joi.string().allow(null, '').required().messages({
    'any.required': 'Customer name is required',
    'string.base': 'Customer name must be a string',
    'string.empty': 'Customer name is required',
  }),
  email: Joi.string().email().allow(null, '').required().messages({
    'any.required': 'Email is required',
    'string.email': 'Email must be a valid email address',
    'string.empty': 'Email is required',
  }),
  phone: Joi.string().allow(null, '').required().messages({
    'any.required': 'Phone is required',
    'string.base': 'Phone must be a string',
    'string.empty': 'Phone is required',
  }),
  voucher: Joi.object({
    voucher_code: Joi.string().allow(null, '').required().messages({
      'any.required': 'Voucher code is required',
      'string.base': 'Voucher code must be a string',
      'string.empty': 'Voucher code is required',
    }),
    card_number: Joi.string().allow(null, '').optional(),
  }).optional(),
  items: Joi.array()
    .items(
      Joi.object({
        product_id: Joi.number().integer().positive().required().messages({
          'any.required': 'Product ID is required',
          'number.base': 'Product ID must be a number',
          'number.integer': 'Product ID must be an integer',
          'number.positive': 'Product ID must be a positive number',
        }),
        schedule_id: Joi.number().integer().positive().required().messages({
          'any.required': 'Schedule ID is required',
          'number.base': 'Schedule ID must be a number',
          'number.integer': 'Schedule ID must be an integer',
          'number.positive': 'Schedule ID must be a positive number',
        }),
        ticket_class_id: Joi.number().integer().positive().optional().messages({
          'number.base': 'Ticket class ID must be a number',
          'number.integer': 'Ticket class ID must be an integer',
          'number.positive': 'Ticket class ID must be a positive number',
        }),
        ticket_type_id: Joi.number().integer().positive().optional().messages({
          'number.base': 'Ticket type ID must be a number',
          'number.integer': 'Ticket type ID must be an integer',
          'number.positive': 'Ticket type ID must be a positive number',
        }),
        quantity: Joi.number().integer().min(1).optional().messages({
          'number.base': 'Quantity must be a number',
          'number.integer': 'Quantity must be an integer',
          'number.min': 'Quantity must be at least 1',
        }),
        seat_id: Joi.string().optional().messages({
          'string.base': 'Seat ID must be a string',
          'string.empty': 'Seat ID cannot be empty',
        }),
        is_deleted: Joi.boolean().optional(),
        selected_addons: Joi.array()
          .items(
            Joi.object({
              id: Joi.number().integer().positive().required(),
              quantity: Joi.number().integer().min(1).required(),
            }),
          )
          .optional(),
        addons: Joi.array()
          .items(
            Joi.object({
              id: Joi.number().integer().positive().required(),
              quantity: Joi.number().integer().min(1).required(),
            }),
          )
          .optional(),
      }),
    )
    .min(1)
    .required()
    .messages({
      'any.required': 'Items are required',
      'array.min': 'Items must contain at least one item',
    }),
  selected_seats: Joi.array()
    .items(
      Joi.object({
        seat_id: Joi.number().integer().positive().optional(),
        seatId: Joi.number().integer().positive().optional(),
        sl_row_num: Joi.alternatives().try(Joi.number(), Joi.string()).optional(),
        row: Joi.alternatives().try(Joi.number(), Joi.string()).optional(),
        seat_row: Joi.string().optional(),
        sl_col_num: Joi.alternatives().try(Joi.number(), Joi.string()).optional(),
        col: Joi.alternatives().try(Joi.number(), Joi.string()).optional(),
        sl_seat_name: Joi.string().optional(),
        seat_number: Joi.string().optional(),
        label: Joi.string().optional(),
        seat_chart_id: Joi.string().allow('', null).optional(),
        chart_id: Joi.string().allow('', null).optional(),
        sl_zone_name: Joi.string().allow('', null).optional(),
        zone_name: Joi.string().allow('', null).optional(),
        seat_zone: Joi.string().allow('', null).optional(),
        zone_id: Joi.string().allow('', null).optional(),
        zoneId: Joi.string().allow('', null).optional(),
        seat_class_id: Joi.number().integer().positive().optional(),
        ticket_class_id: Joi.number().integer().positive().optional(),
        ticket_class: Joi.object({
          id: Joi.number().integer().positive().optional(),
        })
          .optional()
          .unknown(true),
      }).unknown(true),
    )
    .optional(),
}).options({ abortEarly: false });

export const checkoutBodySchema = Joi.object({
  reservation_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Reservation ID is required',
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
  payment_mode_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Payment mode is required',
    'number.base': 'Payment mode ID must be a number',
    'number.integer': 'Payment mode ID must be an integer',
    'number.positive': 'Payment mode ID must be a positive number',
  }),

  payment_notes: Joi.string().allow('', null).optional(),
}).options({ abortEarly: false });

export const bookingDetailsByTransactionIdParamsSchema = Joi.object({
  transaction_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Transaction ID is required',
    'number.base': 'Transaction ID must be a number',
    'number.integer': 'Transaction ID must be an integer',
    'number.positive': 'Transaction ID must be a positive number',
  }),
});

export const redeemBookingsBodySchema = Joi.object({
  transaction_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Transaction ID is required',
    'number.base': 'Transaction ID must be a number',
    'number.integer': 'Transaction ID must be an integer',
    'number.positive': 'Transaction ID must be a positive number',
  }),
  business_unit_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Business unit ID is required',
    'number.base': 'Business unit ID must be a number',
  }),
  product_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Product ID is required',
    'number.base': 'Product ID must be a number',
    'number.integer': 'Product ID must be an integer',
    'number.positive': 'Product ID must be a positive number',
  }),
  booking_ids: Joi.array().items(Joi.number().integer().positive()).required().messages({
    'any.required': 'Booking IDs are required',
    'array.items': 'Booking IDs must be an array of numbers',
    'array.min': 'Booking IDs must contain at least one booking ID',
    'number.base': 'Booking ID must be a number',
    'number.integer': 'Booking ID must be an integer',
    'number.positive': 'Booking ID must be a positive number',
  }),
}).options({ abortEarly: false });

export const ticketPdfParamsSchema = Joi.object({
  transaction_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Transaction ID is required',
    'number.base': 'Transaction ID must be a number',
    'number.integer': 'Transaction ID must be an integer',
    'number.positive': 'Transaction ID must be a positive number',
  }),
});

export const reservationIdParamsSchema = Joi.object({
  reservation_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Reservation ID is required',
    'number.base': 'Reservation ID must be a number',
    'number.integer': 'Reservation ID must be an integer',
    'number.positive': 'Reservation ID must be a positive number',
  }),
});

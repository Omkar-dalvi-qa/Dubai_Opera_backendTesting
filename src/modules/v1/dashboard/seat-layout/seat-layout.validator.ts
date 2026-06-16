import Joi from 'joi';

export const screenLayoutsByBusinessUnitQuerySchema = Joi.object({
  business_unit_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Business unit ID must be a number',
    'any.required': 'Business unit ID is required',
  }),
  product_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'Product ID must be a number',
  }),
}).options({ abortEarly: false });

export const seatLayoutScreenIdParamsSchema = Joi.object({
  screenId: Joi.number().integer().positive().required().messages({
    'number.base': 'Screen ID must be a number',
    'any.required': 'Screen ID is required',
  }),
});

export const seatLayoutLayoutIdParamsSchema = Joi.object({
  layoutId: Joi.number().integer().positive().required().messages({
    'number.base': 'Layout ID must be a number',
    'any.required': 'Layout ID is required',
  }),
});

export const seatLayoutProductIdParamsSchema = Joi.object({
  productId: Joi.number().integer().positive().required().messages({
    'number.base': 'Product ID must be a number',
    'any.required': 'Product ID is required',
  }),
});

export const applyLayoutToEventProductBodySchema = Joi.object({
  layout_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Layout ID must be a number',
    'any.required': 'Layout ID is required',
  }),
}).options({ abortEarly: false, stripUnknown: true });

export const seatLayoutChartIdParamsSchema = Joi.object({
  chartId: Joi.string().trim().min(8).max(80).required().messages({
    'string.base': 'Chart ID must be a string',
    'any.required': 'Chart ID is required',
  }),
});

export const getSeatLayoutPublicQuerySchema = Joi.object({
  layout_chart_id: Joi.string().trim().min(8).max(80).required().messages({
    'string.base': 'layout_chart_id must be a string',
    'any.required': 'layout_chart_id is required',
  }),
  event_config_id: Joi.number().integer().positive().required().messages({
    'number.base': 'event_config_id must be a number',
    'any.required': 'event_config_id is required',
  }),
}).options({ abortEarly: false });

export const getSeatLayoutPublicParamsSchema = Joi.object({
  layout_chart_id: Joi.string().trim().min(8).max(80).required().messages({
    'string.base': 'layout_chart_id must be a string',
    'any.required': 'layout_chart_id is required',
  }),
  event_config_id: Joi.number().integer().positive().required().messages({
    'number.base': 'event_config_id must be a number',
    'any.required': 'event_config_id is required',
  }),
}).options({ abortEarly: false });

export const saveSeatLayoutBodySchema = Joi.object({
  event_config_id: Joi.number().integer().positive().optional(),
  screen_id: Joi.number().integer().positive().required(),
  screen_layout: Joi.alternatives().try(Joi.array(), Joi.object()).required(),
  screen_meta_data: Joi.alternatives().try(Joi.object(), Joi.array(), Joi.string()).required(),
  sl_row_num_tot: Joi.number().integer().min(0).required(),
  sl_col_num_tot: Joi.number().integer().min(0).required(),
}).options({ abortEarly: false, stripUnknown: true });

export const createScreenLayoutBodySchema = Joi.object({
  label: Joi.string().max(255).allow('', null).optional(),
  product_id: Joi.number().integer().positive().optional(),
}).options({ abortEarly: false, stripUnknown: true });

export const setActiveScreenLayoutBodySchema = Joi.object({
  layout_id: Joi.number().integer().positive().required(),
}).options({ abortEarly: false, stripUnknown: true });

export const patchScreenLayoutBodySchema = Joi.object({
  label: Joi.string().max(255).allow('', null).required(),
}).options({ abortEarly: false, stripUnknown: true });

/** Merge `sl_meta_data.seat_status` per canvas seat id (`sl_meta_data.id`) without replacing the full layout. */
export const patchLayoutSeatStatusesBodySchema = Joi.object({
  event_config_id: Joi.number().integer().positive().required(),
  seat_status_updates: Joi.object()
    .pattern(
      Joi.string().trim().min(1).max(200),
      Joi.alternatives().try(
        Joi.string().uppercase().valid('SOLD', 'HOLD', 'RESERVED'),
        Joi.valid(null),
      ),
    )
    .min(1)
    .required(),
}).options({ abortEarly: false, stripUnknown: true });

export const patchLayoutSeatTicketClassesBodySchema = Joi.object({
  event_config_id: Joi.number().integer().positive().required(),
  seat_ticket_class_updates: Joi.object()
    .pattern(
      Joi.string().trim().min(1).max(200),
      Joi.alternatives().try(
        Joi.number().integer().positive(),
        Joi.valid(null),
      ),
    )
    .min(1)
    .required(),
}).options({ abortEarly: false, stripUnknown: true });

export const seatLayoutSeatTypesQuerySchema = Joi.object({
  event_config_id: Joi.number().integer().positive().optional(),
}).options({ abortEarly: false, stripUnknown: true });

/** sbseat-layout editor: optional schedule scope (`schedule_id` omitted = master layout). */
export const sbLayoutScheduleQuerySchema = Joi.object({
  schedule_id: Joi.number().integer().positive().optional().messages({
    'number.base': 'schedule_id must be a number',
    'number.integer': 'schedule_id must be an integer',
    'number.positive': 'schedule_id must be positive',
  }),
}).options({ abortEarly: false });

export const sbLayoutScheduleRequiredQuerySchema = Joi.object({
  schedule_id: Joi.number().integer().positive().required().messages({
    'number.base': 'schedule_id must be a number',
    'number.integer': 'schedule_id must be an integer',
    'number.positive': 'schedule_id must be positive',
    'any.required': 'schedule_id is required',
  }),
}).options({ abortEarly: false });

const sbLayoutSeatSchema = Joi.object({
  id: Joi.number().integer().optional(),
  row: Joi.number().integer().min(0).required(),
  name: Joi.string().allow('').required(),
  col: Joi.number().integer().min(0).required(),
  ticket_class_id: Joi.number().integer().min(0).required(),
  status: Joi.number().integer().min(0).max(10).required(),
  seat_id: Joi.string().trim().min(1).max(200).required(),
  Xposition: Joi.number().required(),
  Yposition: Joi.number().required(),
  rotation: Joi.number().optional(),
  is_table_seat: Joi.boolean().allow(null).optional(),
  is_round: Joi.boolean().optional(),
  zone_id: Joi.string().allow(null, '').optional(),
  zone_name: Joi.string().allow(null, '').optional(),
  gate_id: Joi.string().allow(null, '').optional(),
  gate_name: Joi.string().allow(null, '').optional(),
  seat_type: Joi.string().optional(),
  blocked_type_id: Joi.number().integer().positive().allow(null).optional(),
  blocked_type_name: Joi.string().allow(null, '').optional(),
  sale_channel_id: Joi.number().integer().positive().allow(null).optional(),
  sale_channel_code: Joi.string().allow(null, '').optional(),
  sale_channel_name: Joi.string().allow(null, '').optional(),
  is_standing_section: Joi.boolean().optional(),
  standing_id: Joi.string().allow(null, '').optional(),
  standing_name: Joi.string().allow(null, '').optional(),
  seat_group_id: Joi.string().trim().max(200).allow(null, '').optional(),
  blocked_until: Joi.string().isoDate().allow(null).optional(),
});

const sbLayoutGeometrySchema = Joi.object({
  type: Joi.string().trim().min(1).required(),
  geometry: Joi.object({
    id: Joi.string().trim().min(1).required(),
  })
    .unknown(true)
    .required(),
});

export const saveSbLayoutBodySchema = Joi.object({
  schedule_id: Joi.number().integer().positive().allow(null).optional(),
  currency_code: Joi.string().allow(null, '').optional(),
  seats: Joi.array().items(sbLayoutSeatSchema).required(),
  geometry: Joi.array().items(sbLayoutGeometrySchema).required(),
  seat_classes: Joi.array().optional(),
  blocked_seats: Joi.array().optional(),
}).options({ abortEarly: false, stripUnknown: true });

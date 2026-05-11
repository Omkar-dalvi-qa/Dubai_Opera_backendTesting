import Joi from 'joi';

const ymd = Joi.string()
  .pattern(/^\d{4}-\d{2}-\d{2}$/)
  .required()
  .messages({
    'string.pattern.base': 'Date must be YYYY-MM-DD',
  });

export const getEventSchedulerEventsQuerySchema = Joi.object({
  business_unit_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Business unit ID must be a number',
    'number.integer': 'Business unit ID must be an integer',
    'number.positive': 'Business unit ID must be a positive number',
    'any.required': 'Business unit ID is required',
  }),
}).options({ abortEarly: false });

export const getEventSchedulerConfigsQuerySchema = Joi.object({
  business_unit_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Business unit ID must be a number',
    'number.integer': 'Business unit ID must be an integer',
    'number.positive': 'Business unit ID must be a positive number',
    'any.required': 'Business unit ID is required',
  }),
  start_date: ymd,
  end_date: ymd,
  screen_id: Joi.number().integer().positive().required().messages({
    'number.base': 'Screen ID must be a number',
    'number.integer': 'Screen ID must be an integer',
    'number.positive': 'Screen ID must be a positive number',
    'any.required': 'Screen ID is required',
  }),
}).options({ abortEarly: false });

const optionalYmd = Joi.string()
  .trim()
  .allow('', null)
  .optional()
  .custom((val, helpers) => {
    if (val == null || val === '') return undefined;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(val))) {
      return helpers.error('any.invalid');
    }
    return String(val);
  });

const hhmm = Joi.string()
  .pattern(/^([01]\d|2[0-3]):[0-5]\d$/)
  .required()
  .messages({
    'string.pattern.base': 'Time must be HH:mm (24h)',
  });

const optionalDetPerformanceCode = Joi.string()
  .trim()
  .max(255)
  .allow('', null)
  .optional()
  .custom((val) => {
    if (val === undefined) return undefined;
    if (val === null || val === '') return null;
    return String(val).trim();
  });

const timeRangeAndRegistrationCustom = (
  value: Record<string, unknown>,
  helpers: Joi.CustomHelpers,
) => {
  const start = value['start_time'] as string;
  const end = value['end_time'] as string;
  const [sh = 0, sm = 0] = start.split(':').map((x: string) => Number.parseInt(x, 10));
  const [eh = 0, em = 0] = end.split(':').map((x: string) => Number.parseInt(x, 10));
  const smin = sh * 60 + sm;
  const emin = eh * 60 + em;
  if (emin <= smin) {
    return helpers.error('any.custom', {
      message: 'end_time must be after start_time',
    });
  }
  const rs = value['registration_start_date'];
  const re = value['registration_end_date'];
  if (rs && re && String(re) < String(rs)) {
    return helpers.error('any.custom', {
      message: 'registration_end_date must be on or after registration_start_date',
    });
  }
  const occurrenceDate = value['date'];
  if (re && occurrenceDate && String(re) > String(occurrenceDate)) {
    return helpers.error('any.custom', {
      message: 'registration_end_date must be on or before date',
    });
  }
  return value;
};

export const createSchedulerOccurrenceBodySchema = Joi.object({
  business_unit_id: Joi.number().integer().positive().required(),
  screen_id: Joi.number().integer().positive().required(),
  product_id: Joi.number().integer().positive().required(),
  date: ymd,
  start_time: hhmm,
  end_time: hhmm,
  name: Joi.string().allow('', null).optional(),
  description: Joi.string().allow('', null).optional(),
  price_card_id: Joi.number().integer().positive().allow(null).optional(),
  layout_id: Joi.number().integer().positive().required(),
  is_seat_booking_enabled: Joi.boolean().optional(),
  registration_start_date: optionalYmd,
  registration_end_date: optionalYmd,
  is_active: Joi.boolean().optional(),
  det_performance_code: optionalDetPerformanceCode,
})
  .custom(timeRangeAndRegistrationCustom)
  .options({ abortEarly: false });

/** PATCH: optional fields default from DB when omitted (e.g. drag-reschedule sends only date/times). */
export const updateSchedulerOccurrenceBodySchema = Joi.object({
  business_unit_id: Joi.number().integer().positive().required(),
  screen_id: Joi.number().integer().positive().required(),
  product_id: Joi.number().integer().positive().required(),
  date: ymd,
  start_time: hhmm,
  end_time: hhmm,
  name: Joi.string().allow('', null).optional(),
  description: Joi.string().allow('', null).optional(),
  price_card_id: Joi.number().integer().positive().optional(),
  layout_id: Joi.number().integer().positive().allow(null).optional(),
  is_seat_booking_enabled: Joi.boolean().optional(),
  registration_start_date: optionalYmd,
  registration_end_date: optionalYmd,
  is_active: Joi.boolean().optional(),
  det_performance_code: optionalDetPerformanceCode,
})
  .custom(timeRangeAndRegistrationCustom)
  .options({ abortEarly: false });

export const updateSchedulerOccurrenceParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required(),
}).options({ abortEarly: false });

const ymdItem = Joi.string()
  .pattern(/^\d{4}-\d{2}-\d{2}$/)
  .required()
  .messages({
    'string.pattern.base': 'Each date must be YYYY-MM-DD',
  });

export const copySchedulerScheduleBodySchema = Joi.object({
  business_unit_id: Joi.number().integer().positive().required(),
  screen_id: Joi.number().integer().positive().required(),
  source_date: ymd,
  target_dates: Joi.array().items(ymdItem).min(1).max(400).required(),
})
  .custom((value, helpers) => {
    const targets = value.target_dates as string[];
    const set = new Set(targets);
    if (set.size !== targets.length) {
      return helpers.error('any.custom', {
        message: 'target_dates must not contain duplicates',
      });
    }
    return value;
  })
  .options({ abortEarly: false });

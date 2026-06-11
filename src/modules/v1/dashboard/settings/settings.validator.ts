import Joi from "joi";

const numberSchema = Joi.number().integer().positive().allow(null, "").messages({
    'number.base': 'Must be a number',
    'number.integer': 'Must be an integer',
    'number.positive': 'Must be a positive number',
});

export const updateSettingsBodySchema = Joi.object({
    name: Joi.string().optional().allow(""),
    description: Joi.string().optional().allow(""),
    code: Joi.string().optional().allow(""),
    registration_number: Joi.string().optional().allow(""),
    phone_primary: Joi.string().optional().allow(""),
    phone_country_code: Joi.string().optional().allow(""),
    email_primary: Joi.string().email().optional().allow(""),
    currency_id: Joi.number()
        .integer()
        .positive()
        .required()
        .messages({
            'any.required': 'Currency ID is required',
            'number.base': 'Currency ID must be a number',
            'number.integer': 'Currency ID must be an integer',
            'number.positive': 'Currency ID must be a positive number',
        }),
    timezone_id: numberSchema.optional().messages({
        'number.base': 'Timezone ID must be a number',
    }),
    country_id: numberSchema.optional().messages({
        'number.base': 'Country ID must be a number',
    }),
    city_id: numberSchema.optional().messages({
        'number.base': 'City ID must be a number',
    }),
    tax_type_ids: Joi.array().items(Joi.number().integer().positive()).optional().messages({
        'array.base': 'Tax type IDs must be an array',
        'number.base': 'Tax type IDs must contain numbers',
    }),
    address_line1: Joi.string().optional().allow(""),
    is_active: Joi.boolean().optional(),
    time_format: Joi.string().optional(),
    date_format: Joi.string().optional().allow(null,""),
    smtp_host: Joi.string().optional().allow(""),
    smtp_port: Joi.string().optional().allow(""),
    smtp_username: Joi.string().optional().allow(""),
    smtp_password: Joi.string().optional().allow(""),
    smtp_from_email: Joi.string().optional().allow(""),
    smtp_from_name: Joi.string().optional().allow(""),
    logo_url: Joi.string().optional().allow(null, ""),
    logo_url_light: Joi.string().optional().allow(null, ""),
    logo_url_dark: Joi.string().optional().allow(null, ""),
    has_location: Joi.boolean().optional(),
    has_sublocation: Joi.boolean().optional(),
    has_movie_scheduler: Joi.boolean().optional(),
    has_calender_scheduler: Joi.boolean().optional(),
    has_fnb: Joi.boolean().optional(),
    has_event: Joi.boolean().optional(),
    has_course: Joi.boolean().optional(),
    has_cashcard: Joi.boolean().optional(),
    integrations: Joi.array().items(
        Joi.object({
            id: Joi.number().integer().positive().optional(),
            title: Joi.string().trim().required(),
            settings: Joi.object().optional().allow(null).unknown(true),
            is_active: Joi.boolean().optional(),
        })
    ).optional(),
}).min(1).messages({
    'object.min': 'At least one field must be provided to update settings',
});
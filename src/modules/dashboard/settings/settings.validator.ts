import Joi from "joi";

const numberSchema = Joi.number().integer().positive().allow(null, "").messages({
    'number.base': 'must be a number',
    'number.integer': 'must be an integer',
    'number.positive': 'must be positive',
});

export const updateSettingsBodySchema = Joi.object({
    name: Joi.string().optional().allow(""),
    description: Joi.string().optional().allow(""),
    code: Joi.string().optional().allow(""),
    registration_number: Joi.string().optional().allow(""),
    phone_primary: Joi.string().optional().allow(""),
    phone_country_code: Joi.string().optional().allow(""),
    email_primary: Joi.string().email().optional().allow(""),
    currency_id: numberSchema.optional().messages({
        'number.base': 'currency_id must be a number',
    }),
    timezone_id: numberSchema.optional().messages({
        'number.base': 'timezone_id must be a number',
    }),
    country_id: numberSchema.optional().messages({
        'number.base': 'country_id must be a number',
    }),
    city_id: numberSchema.optional().messages({
        'number.base': 'city_id must be a number',
    }),
    tax_type_ids: Joi.array().items(Joi.number().integer().positive()).optional().messages({
        'array.base': 'tax_type_ids must be an array',
        'number.base': 'tax_type_ids must contain numbers',
    }),
    address_line1: Joi.string().optional().allow(""),
    is_active: Joi.boolean().optional(),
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
}).min(1);
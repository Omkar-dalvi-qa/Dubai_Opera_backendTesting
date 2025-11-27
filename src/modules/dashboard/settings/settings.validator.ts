import Joi from "joi";

export const updateSettingsBodySchema = Joi.object({
    name: Joi.string().optional().allow(""),
    description: Joi.string().optional().allow(""),
    logo_url: Joi.string().uri().optional(),
    code: Joi.string().optional().allow(""),
    registration_number: Joi.string().optional().allow(""),
    phone_primary: Joi.string().optional().allow(""),
    email_primary: Joi.string().email().optional().allow(""),

    currency_id: Joi.string().uuid().optional(),
    timezone_id: Joi.string().uuid().optional(),
    country_id: Joi.string().uuid().optional(),
    city_id: Joi.string().uuid().optional(),

    address_line1: Joi.string().optional().allow(""),

    is_active: Joi.boolean().optional(),
    smtp_host: Joi.string().optional(),
    smtp_port: Joi.string().optional(),
    smtp_username: Joi.string().optional(),
    smtp_password: Joi.string().optional(),
    smtp_from_email: Joi.string().optional(),
    smtp_from_name: Joi.string().optional(),
}).min(1);
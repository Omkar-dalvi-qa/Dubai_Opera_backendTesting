import Joi from "joi";

export const updateSettingsBodySchema = Joi.object({
    name: Joi.string().optional(),
    description: Joi.string().optional(),
    logo_url: Joi.string().uri().optional(),
    code: Joi.string().optional(),
    registration_number: Joi.string().optional(),
    phone_primary: Joi.string().optional(),
    email_primary: Joi.string().email().optional(),

    currency_id: Joi.string().uuid().optional(),
    timezone_id: Joi.string().uuid().optional(),
    country_id: Joi.string().uuid().optional(),
    city_id: Joi.string().uuid().optional(),

    address_line1: Joi.string().optional(),

    is_active: Joi.boolean().optional(),
    smtp_host: Joi.string().optional(),
    smtp_port: Joi.string().optional(),
    smtp_username: Joi.string().optional(),
    smtp_password: Joi.string().optional(),
    smtp_from_email: Joi.string().optional(),
    smtp_from_name: Joi.string().optional(),
}).min(1);
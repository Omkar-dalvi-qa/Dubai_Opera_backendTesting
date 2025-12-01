import Joi from "joi";

export const updateSettingsBodySchema = Joi.object({
    name: Joi.string().optional().allow(""),
    description: Joi.string().optional().allow(""),
    code: Joi.string().optional().allow(""),
    registration_number: Joi.string().optional().allow(""),
    phone_primary: Joi.string().optional().allow(""),
    email_primary: Joi.string().email().optional().allow(""),
    currency_id: Joi.string().uuid().optional().allow(""),
    timezone_id: Joi.string().uuid().optional().allow(""),
    country_id: Joi.string().uuid().optional().allow(""),
    city_id: Joi.string().uuid().optional().allow(""),
    tax_type_ids: Joi.array().items(Joi.string().uuid()).optional().allow(""),
    address_line1: Joi.string().optional().allow(""),
    is_active: Joi.boolean().optional(),
    smtp_host: Joi.string().optional().allow(""),
    smtp_port: Joi.string().optional().allow(""),
    smtp_username: Joi.string().optional().allow(""),
    smtp_password: Joi.string().optional().allow(""),
    smtp_from_email: Joi.string().optional().allow(""),
    smtp_from_name: Joi.string().optional().allow(""),
    logo_url: Joi.string().optional().allow(""),
}).min(1);
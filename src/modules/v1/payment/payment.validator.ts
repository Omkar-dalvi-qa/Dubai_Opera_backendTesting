import Joi from 'joi';

export const initiateUpgPaymentBodySchema = Joi.object({
  order_id: Joi.string().trim().min(1).max(100).required(),
  total_amount: Joi.string().trim().min(1).max(50).required(),
  UUId: Joi.any().optional().allow(null),
  payment_type: Joi.string().trim().min(1).max(100).required(),
  payment_data: Joi.array()
    .items(
      Joi.object({
        type: Joi.string().trim().min(1).max(20).required(),
        // Some payment types (or tokenized flows) may send empty string.
        data: Joi.string().trim().allow('').required(),
      }).required(),
    )
    .min(1)
    .required(),
  otp: Joi.any().optional().allow(null),
  otp_reference: Joi.any().optional().allow(null),
  Header: Joi.any().optional().allow(null),
  PreviousOrder_id: Joi.any().optional().allow(null),
  TokenId: Joi.any().optional().allow(null),
  customer_identifier: Joi.string().trim().min(1).max(200).required(),
  other_parameters: Joi.any().optional().allow(null),
  CallbackURL: Joi.string().trim().min(1).max(500).required(),
  ApprovalCode: Joi.string().allow('').optional(),
  PaymentDetails: Joi.any().optional().allow(null),

  /** Optional: if present, use this instead of generating a new jwt-token. */
  jwt_token: Joi.string().trim().min(1).max(4000).optional(),
}).options({ abortEarly: false, stripUnknown: true });

export const getPaymentStatusBodySchema = Joi.object({
  OrderId: Joi.string().trim().min(1).max(100).required(),
  /** Optional: if present, use this instead of generating a new jwt-token. */
  jwt_token: Joi.string().trim().min(1).max(4000).optional(),
}).options({ abortEarly: false, stripUnknown: true });

export const validatePayLaterParamsSchema = Joi.object({
  reservation_id: Joi.string().uuid({ version: ['uuidv4', 'uuidv7'] }).required(),
}).options({ abortEarly: false, stripUnknown: true });

const paymentRedirectSummarySchema = Joi.object({
  title: Joi.string().allow('').optional(),
  caption: Joi.string().allow('').optional(),
  description: Joi.string().allow('').optional(),
  amount: Joi.string().allow('').optional(),
  image_url: Joi.string().allow('').optional(),
});

export const initiateRedirectBodySchema = Joi.object({
  order_id: Joi.string().trim().min(1).max(100).required(),
  payment_type: Joi.string().trim().min(1).max(100).required(),
  total_amount: Joi.string().trim().min(1).max(50).required(),
  currency: Joi.string().trim().max(10).optional(),
  upg_hash: Joi.string().allow('').optional(),
  customer_identifier: Joi.string().allow('').optional(),
  customer_details: Joi.string().allow('').optional(),
  payment_summary: Joi.array().items(paymentRedirectSummarySchema).optional(),
  payment_title: Joi.string().allow('').optional(),
  payment_description: Joi.string().allow('').optional(),
  CallbackURL: Joi.string().trim().min(1).max(500).optional(),
  SuccessURL: Joi.string().trim().min(1).max(500).optional(),
  FailureURL: Joi.string().trim().min(1).max(500).optional(),
  jwt_token: Joi.string().trim().min(1).max(4000).optional(),
  language: Joi.string().trim().max(10).optional(),
  country: Joi.string().trim().max(10).optional(),
  browser: Joi.string().trim().max(50).optional(),
  client_ip: Joi.string().trim().max(64).optional(),
  device: Joi.string().trim().max(50).optional(),
  os: Joi.string().trim().max(50).optional(),
  os_version: Joi.string().trim().max(20).optional(),
  app_version: Joi.string().trim().max(20).optional(),
}).options({ abortEarly: false, stripUnknown: true });


import Joi from 'joi';

/** Query validation for GET /master/categories */
export const getEventCategoriesQuerySchema = Joi.object({
  product_type: Joi.string().valid('EVENT', 'COURSE', 'PRODUCT', 'CASH_CARD').required().messages({
    'string.base': 'Product type must be a string',
    'any.only': 'Product type must be either EVENT or COURSE or PRODUCT or CASH_CARD',
    'any.required': 'Product type is required',
  }),
}).options({ abortEarly: false });

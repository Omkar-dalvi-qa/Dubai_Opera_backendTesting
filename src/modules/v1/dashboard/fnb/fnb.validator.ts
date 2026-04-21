import Joi from 'joi';

/** Path param `:id` for numeric FNB entity routes. */
export const fnbNumericIdParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'Id must be a number',
    'any.required': 'Id is required',
  }),
});

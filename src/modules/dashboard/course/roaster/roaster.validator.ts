import Joi from 'joi';

const numberSchema = Joi.number().integer().positive().messages({
  'number.base': 'must be a number',
  'number.integer': 'must be an integer',
  'number.positive': 'must be positive',
});

export const getRoasterDataQuerySchema = Joi.object({
  business_unit_id: numberSchema.required().messages({
    'any.required': 'business_unit_id is required',
  }),
  instructor_ids: Joi.alternatives()
    .try(
      Joi.string()
        .optional()
        .allow('')
        .custom((value, helpers) => {
          // If empty string, allow it (will fetch all instructors)
          if (!value || value.trim() === '') {
            return value;
          }
          // Validate comma-separated string contains valid numbers
          const ids = value.split(',').map((id: string) => id.trim()).filter((id: string) => id !== '');
          if (ids.length === 0) {
            return value; // Empty is allowed
          }
          const invalidIds = ids.filter((id: string) => {
            const num = Number.parseInt(id, 10);
            return isNaN(num) || num <= 0;
          });
          if (invalidIds.length > 0) {
            return helpers.error('any.custom', { message: 'All instructor_ids must be positive integers' });
          }
          return value;
        })
        .messages({
          'string.base': 'instructor_ids must be a string or array',
          'any.custom': 'instructor_ids must contain valid positive integers',
        }),
      Joi.array()
        .items(numberSchema)
        .optional()
        .messages({
          'array.base': 'instructor_ids must be a string or array',
        }),
    )
    .optional()
    .allow(null, ''),
}).options({ abortEarly: false });

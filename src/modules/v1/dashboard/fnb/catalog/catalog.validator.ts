import Joi from 'joi';
import { fnbNumericIdParamsSchema } from '../fnb.validator';

export const foodCategoryIdParamsSchema = fnbNumericIdParamsSchema;
export const stationIdParamsSchema = fnbNumericIdParamsSchema;
export const vipProgramIdParamsSchema = fnbNumericIdParamsSchema;

export const foodCategoryContentParamsSchema = Joi.object({
  id: Joi.number().integer().positive().required(),
});

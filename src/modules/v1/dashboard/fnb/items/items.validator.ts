import Joi from 'joi';
import { fnbNumericIdParamsSchema } from '../fnb.validator';

/** `:itemId` in `/fnb/items/:itemId/modifier-mappings` (menu item id). */
export const fnbItemIdParamsSchema = Joi.object({
  itemId: Joi.number().integer().positive().required(),
});

export const itemIdParamsSchema = fnbNumericIdParamsSchema;

export const customizationIdParamsSchema = fnbNumericIdParamsSchema;

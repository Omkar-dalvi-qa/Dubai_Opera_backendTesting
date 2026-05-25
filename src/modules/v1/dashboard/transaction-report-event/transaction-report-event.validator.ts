import Joi from 'joi';
import { getTransactionReportQuerySchema } from '../transaction-report-opera/transaction-report-opera.validator';

const idListSchema = Joi.alternatives()
  .try(
    Joi.number().integer().positive(),
    Joi.string().pattern(/^\d+(,\d+)*$/),
  )
  .optional();

export const getTransactionReportEventQuerySchema =
  getTransactionReportQuerySchema.keys({
    user_id: Joi.any().strip(),
    payment_mode_id: Joi.any().strip(),
    product_id: idListSchema.messages({
      'alternatives.match': 'Event ID must be a number or comma-separated numbers',
    }),
    schedule_id: idListSchema.messages({
      'alternatives.match': 'Schedule ID must be a number or comma-separated numbers',
    }),
  });

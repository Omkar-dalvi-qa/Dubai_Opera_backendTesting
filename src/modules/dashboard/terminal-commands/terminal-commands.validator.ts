import Joi from 'joi';
import { CommandType, CommandStatus } from '@prisma/client';

const numberSchema = Joi.number()
  .integer()
  .positive()
  .messages({
    'number.base': 'must be a number',
    'number.integer': 'must be an integer',
    'number.positive': 'must be positive',
  });

const commandTypeValues = Object.values(CommandType);
const commandStatusValues = Object.values(CommandStatus);

export const getAllTerminalCommandsQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  sort: Joi.string()
    .valid(
      'created_at:asc',
      'created_at:desc',
      'logged_at:asc',
      'logged_at:desc',
      'status:asc',
      'status:desc',
    )
    .default('created_at:desc'),
  terminal_id: numberSchema.optional(),
  command_type: Joi.string()
    .valid(...commandTypeValues)
    .optional(),
  status: Joi.string()
    .valid(...commandStatusValues)
    .optional(),
});

export const terminalCommandIdParamsSchema = Joi.object({
  id: numberSchema.required(),
});

export const createTerminalCommandBodySchema = Joi.object({
  terminal_id: numberSchema.required(),
  command_type: Joi.string()
    .valid(...commandTypeValues)
    .required(),
  command_payload: Joi.object().optional().allow(null),
  status: Joi.string()
    .valid(...commandStatusValues)
    .default('PENDING'),
}).options({ abortEarly: false });

export const updateTerminalCommandBodySchema = Joi.object({
  command_type: Joi.string()
    .valid(...commandTypeValues)
    .optional(),
  command_payload: Joi.object().optional().allow(null),
  status: Joi.string()
    .valid(...commandStatusValues)
    .optional(),
})
  .min(1)
  .messages({
    'object.min': 'at least one field must be provided for update',
  })
  .options({ abortEarly: false });

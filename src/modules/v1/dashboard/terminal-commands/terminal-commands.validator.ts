import Joi from 'joi';
import { CommandType, CommandStatus } from '@prisma/client';

const numberSchema = Joi.number()
  .integer()
  .positive()
  .messages({
    'number.base': 'Must be a number',
    'number.integer': 'Must be an integer',
    'number.positive': 'Must be a positive number',
  });

const commandTypeValues = Object.values(CommandType);
const commandStatusValues = Object.values(CommandStatus);

export const getAllTerminalCommandsQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1).messages({
    'number.base': 'Page must be a number',
    'number.min': 'Page must be at least 1',
  }),
  limit: Joi.number().integer().min(1).max(100).default(10).messages({
    'number.base': 'Limit must be a number',
    'number.min': 'Limit must be at least 1',
    'number.max': 'Limit must not exceed 100',
  }),
  sort: Joi.string()
    .valid(
      'created_at:asc',
      'created_at:desc',
      'logged_at:asc',
      'logged_at:desc',
      'status:asc',
      'status:desc',
    )
    .default('created_at:desc')
    .messages({
      'string.base': 'Sort must be a string',
      'any.only': 'Sort must be one of the valid sort options',
    }),
  terminal_id: numberSchema.optional().messages({
    'number.base': 'Terminal ID must be a number',
  }),
  command_type: Joi.string()
    .valid(...commandTypeValues)
    .optional(),
  status: Joi.string()
    .valid(...commandStatusValues)
    .optional(),
});

export const terminalCommandIdParamsSchema = Joi.object({
  id: numberSchema.required().messages({
    'any.required': 'Terminal command ID is required',
    'number.base': 'Terminal command ID must be a number',
    'number.integer': 'Terminal command ID must be an integer',
    'number.positive': 'Terminal command ID must be a positive number',
  }),
});

export const createTerminalCommandBodySchema = Joi.object({
  terminal_id: numberSchema.required().messages({
    'any.required': 'Terminal ID is required',
  }),
  command_type: Joi.string()
    .valid(...commandTypeValues)
    .required()
    .messages({
      'any.required': 'Command type is required',
    }),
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
    'object.min': 'At least one field must be provided to update the terminal command',
  })
  .options({ abortEarly: false });

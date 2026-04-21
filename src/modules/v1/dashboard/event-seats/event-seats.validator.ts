import Joi from 'joi';

const gridIndex = Joi.number().integer().min(0).required();

const MAX_CELLS = 5000;

/** GET /dashboard/seats — viewport window (inclusive row/col bounds). */
export const listEventSeatsQuerySchema = Joi.object({
  eventId: Joi.number().integer().positive().required().messages({
    'number.base': 'eventId must be a positive integer',
    'any.required': 'eventId is required',
  }),
  rowStart: gridIndex,
  rowEnd: gridIndex,
  colStart: gridIndex,
  colEnd: gridIndex,
})
  .custom((value, helpers) => {
    const { rowStart, rowEnd, colStart, colEnd } = value as {
      rowStart: number;
      rowEnd: number;
      colStart: number;
      colEnd: number;
    };
    if (rowEnd < rowStart) {
      return helpers.error('custom.rowRange');
    }
    if (colEnd < colStart) {
      return helpers.error('custom.colRange');
    }
    const cells = (rowEnd - rowStart + 1) * (colEnd - colStart + 1);
    if (cells > MAX_CELLS) {
      return helpers.error('custom.tooManyCells');
    }
    return value;
  })
  .messages({
    'custom.rowRange': 'rowEnd must be greater than or equal to rowStart',
    'custom.colRange': 'colEnd must be greater than or equal to colStart',
    'custom.tooManyCells': `Viewport too large. Maximum ${MAX_CELLS} seats per request.`,
  });

/** GET /dashboard/seats/summary?eventId= — cheap check for live rows (UI default mock vs API). */
export const eventSeatSummaryQuerySchema = Joi.object({
  eventId: Joi.number().integer().positive().required(),
});

/** POST /dashboard/seats/sync-from-layout — hydrate `event_seat` from `screen_layout.layout_seats`. */
export const syncEventSeatsFromLayoutBodySchema = Joi.object({
  eventId: Joi.number().integer().positive().required(),
  layoutId: Joi.number().integer().positive().required(),
  mode: Joi.string().valid('replace_all', 'insert_only').default('insert_only'),
}).options({ stripUnknown: true });

/** POST /dashboard/seats/sync-world-from-layout — only `world_x` / `world_y` from layout meta. */
export const syncWorldPositionsFromLayoutBodySchema = Joi.object({
  eventId: Joi.number().integer().positive().required(),
  layoutId: Joi.number().integer().positive().required(),
}).options({ stripUnknown: true });

const worldCoord = Joi.number().required();

/** GET /dashboard/seats/world-viewport — axis-aligned world rectangle (editor X/Y space). */
export const listEventSeatsWorldViewportQuerySchema = Joi.object({
  eventId: Joi.number().integer().positive().required(),
  minX: worldCoord,
  maxX: worldCoord,
  minY: worldCoord,
  maxY: worldCoord,
})
  .custom((value, helpers) => {
    const { minX, maxX, minY, maxY } = value as {
      minX: number;
      maxX: number;
      minY: number;
      maxY: number;
    };
    if (maxX < minX) return helpers.error('custom.xRange');
    if (maxY < minY) return helpers.error('custom.yRange');
    const span = Math.max(maxX - minX, 1) * Math.max(maxY - minY, 1);
    if (!Number.isFinite(span) || span > 1e12) {
      return helpers.error('custom.span');
    }
    return value;
  })
  .messages({
    'custom.xRange': 'maxX must be greater than or equal to minX',
    'custom.yRange': 'maxY must be greater than or equal to minY',
    'custom.span': 'World viewport span is invalid or too large',
  });

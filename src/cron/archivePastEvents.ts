import * as cron from 'node-cron';
import { DateTime } from 'luxon';
import { product_status, product_type } from '@prisma/client';
import { prisma } from '@/config/prisma';
import { logger } from '@/config/logger';
import { redisService } from '@/services/redis.service';

const DUBAI_TZ = 'Asia/Dubai';
const GRACE_HOURS = 5;
const EVENT_SEASON_LIST_CACHE_PREFIX = 'event_seasons:list:';

let isProcessing = false;

/** Wall-clock date/time stored as UTC components (scheduler convention). */
function scheduleWallClockInZone(dt: Date, zone: string): DateTime {
  const ymd = DateTime.fromJSDate(dt, { zone: 'utc' }).toFormat('yyyy-MM-dd');
  const hms = DateTime.fromJSDate(dt, { zone: 'utc' }).toFormat('HH:mm:ss');
  return DateTime.fromISO(`${ymd}T${hms}`, { zone });
}

function resolveLastEnd(
  maxEnd: Date | null,
  maxStart: Date | null,
): Date | null {
  return maxEnd ?? maxStart;
}

function collectProductIdsPastCutoff(
  rows: { product_id: number; _max: { end_datetime: Date | null; start_datetime: Date | null } }[],
  cutoff: DateTime,
): number[] {
  const productIds: number[] = [];

  for (const row of rows) {
    const lastEnd = resolveLastEnd(row._max.end_datetime, row._max.start_datetime);
    if (!lastEnd) {
      continue;
    }

    const lastEndInDubai = scheduleWallClockInZone(lastEnd, DUBAI_TZ);
    if (lastEndInDubai <= cutoff) {
      productIds.push(row.product_id);
    }
  }

  return productIds;
}

/**
 * Archive EVENT products whose last active schedule ended at least 5 hours ago (Asia/Dubai).
 */
export async function archivePastEvents(): Promise<void> {
  if (isProcessing) {
    logger.info('Skipped: previous archive past events cron still running');
    return;
  }

  isProcessing = true;

  try {
    logger.info('Archiving past events');

    const cutoff = DateTime.now().setZone(DUBAI_TZ).minus({ hours: GRACE_HOURS });

    const eligibleProductFilter = {
      is_deleted: false,
      product_type: product_type.EVENT,
      status: { notIn: [product_status.ARCHIVED, product_status.DRAFT] },
    };

    const scheduleRows = await prisma.schedule.groupBy({
      by: ['product_id'],
      where: {
        is_deleted: false,
        is_active: true,
        start_datetime: { not: null },
        product: eligibleProductFilter,
      },
      _max: { end_datetime: true, start_datetime: true },
    });

    const productIdsFromSchedules = collectProductIdsPastCutoff(scheduleRows, cutoff);

    const scheduleProductIds = new Set(scheduleRows.map(row => row.product_id));

    const eventConfigRows = await prisma.event_config.groupBy({
      by: ['product_id'],
      where: {
        is_deleted: false,
        is_active: true,
        start_datetime: { not: null },
        product: {
          ...eligibleProductFilter,
          id: { notIn: [...scheduleProductIds] },
        },
      },
      _max: { end_datetime: true, start_datetime: true },
    });

    const productIdsFromEventConfigs = collectProductIdsPastCutoff(eventConfigRows, cutoff);

    const productIdsToArchive = [...new Set([...productIdsFromSchedules, ...productIdsFromEventConfigs])];

    if (productIdsToArchive.length === 0) {
      logger.info('No past events eligible for archiving');
      return;
    }

    const result = await prisma.product.updateMany({
      where: { id: { in: productIdsToArchive } },
      data: { status: product_status.ARCHIVED },
    });

    await redisService.delByPattern(`${EVENT_SEASON_LIST_CACHE_PREFIX}*`);

    logger.info(`Archived ${result.count} past event product(s)`);
    logger.debug({ productIds: productIdsToArchive }, 'Past events archived');
  } catch (error) {
    logger.error({ error }, 'Error archiving past events');
  } finally {
    isProcessing = false;
  }
}

/**
 * Start the cron job to archive past events.
 * Runs every 5 hours using Asia/Dubai timezone.
 * Cron format: second minute hour day month day-of-week
 */
export function startArchivePastEventsCron(): cron.ScheduledTask | null {
  logger.info('Starting archive past events cron (every 5 hours, Asia/Dubai)');

  archivePastEvents().catch(error => {
    logger.error(
      { error: error instanceof Error ? error.message : error },
      'Initial archive past events run failed',
    );
  });

  const cronExpression = '0 0 */5 * * *';
  const task = cron.schedule(
    cronExpression,
    () => {
      archivePastEvents().catch(error => {
        logger.error(
          { error: error instanceof Error ? error.message : error },
          'Scheduled archive past events run failed',
        );
      });
    },
    {
      timezone: DUBAI_TZ,
    },
  );

  logger.info('Archive past events cron scheduled successfully');

  (global as any).archivePastEventsCronTask = task;

  process.on('SIGTERM', () => {
    task.stop();
    logger.info('Archive past events cron stopped');
  });

  process.on('SIGINT', () => {
    task.stop();
    logger.info('Archive past events cron stopped');
  });

  return task;
}

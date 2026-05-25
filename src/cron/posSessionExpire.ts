import * as cron from 'node-cron';
import { prisma } from '@/config/prisma';
import { logger } from '@/config/logger';

/**
 * Expire all active POS sessions.
 * Runs daily at 12:00 AM.
 */
export async function expireActivePosSessions(): Promise<void> {
	try {
		logger.info('Expiring active POS sessions');

		const result = await prisma.pos_session.updateMany({
			where: {
				is_deleted: false,
				is_active: true,
			},
			data: {
				is_active: false,
				end_time: new Date(),
			},
		});

		logger.info(`Expired ${result.count} active POS session(s)`);
	} catch (error) {
		logger.error({ error }, 'Error expiring active POS sessions');
	}
}

export function startPosSessionExpireCron(): cron.ScheduledTask | null {
	logger.info('Starting POS session expire cron (daily at 12:00 AM)');

	// Cron syntax: second minute hour day month day-of-week
	const cronExpression = '0 0 0 * * *';
	const task = cron.schedule(
		cronExpression,
		() => {
			expireActivePosSessions();
		},
		{ timezone: 'UTC' },
	);

	(global as any).posSessionExpireCronTask = task;

	process.on('SIGTERM', () => {
		task.stop();
		logger.info('POS session expire cron stopped');
	});

	process.on('SIGINT', () => {
		task.stop();
		logger.info('POS session expire cron stopped');
	});

	return task;
}

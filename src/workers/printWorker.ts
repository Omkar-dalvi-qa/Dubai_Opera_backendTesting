import { connectRabbitMQ, consumeQueue } from '../config/rabbitmq';
import { logger } from '../config/logger';
import { PrintJobMessage, WristbandData } from '../types';

/**
 * Print Worker for enterprise printing operations
 * Handles thermal printing, wristband printing, and virtual printing
 * Processes messages from the print_job queue
 */
class PrintWorker {

  /**
   * Starts the print worker
   * Connects to RabbitMQ and begins consuming print jobs
   * @throws {Error} If worker fails to start
   */
  async start(): Promise<void> {
    try {
      await connectRabbitMQ();
      // Worker started
      
      logger.info('Print worker started');

      // Consume print queue
      await consumeQueue('print_job', async (message) => {
        await this.processPrintJob(message as unknown as PrintJobMessage);
      });

    } catch (error) {
      logger.error({ error }, 'Failed to start print worker');
      throw new Error('Print worker startup failed');
    }
  }

  /**
   * Stops the print worker gracefully
   */
  async stop(): Promise<void> {
    // Worker stopped
    logger.info('Print worker stopped');
  }

  /**
   * Processes print jobs from the queue
   * @param message - Print job message from queue
   * @throws {Error} If print job processing fails
   */
  private async processPrintJob(message: PrintJobMessage): Promise<void> {
    try {
      const job = message;

      logger.info({ 
        jobId: job.jobId, 
        type: job.printType,
        printerId: job.printerId 
      }, 'Processing print job');

      switch (job.printType) {
        case 'THERMAL':
          await this.printThermal(job);
          break;
        case 'BOCA':
          await this.printWristband(job as any);
          break;
        case 'VIRTUAL':
          await this.printVirtual(job);
          break;
        default:
          logger.warn({ printType: job.printType }, 'Unknown print type');
      }

      logger.info({ jobId: job.jobId }, 'Print job completed');
    } catch (error) {
      logger.error({ error }, 'Print job failed');
      throw error;
    }
  }

  /**
   * Handles thermal printing (receipts)
   * @param job - Print job data
   */
  private async printThermal(job: {
    jobId: string;
    printerId: string;
    content: string;
  }): Promise<void> {
    logger.info({ 
      jobId: job.jobId, 
      printerId: job.printerId,
      content: job.content 
    }, 'Printing thermal receipt');
    // TODO: Implement actual thermal printing logic
  }

  /**
   * Handles wristband printing
   * @param job - Print job data with wristband information
   */
  private async printWristband(job: {
    jobId: string;
    printerId: string;
    wristbandData: WristbandData;
  }): Promise<void> {
    logger.info({ 
      jobId: job.jobId, 
      printerId: job.printerId,
      wristbandData: job.wristbandData 
    }, 'Printing wristband');
    // TODO: Implement actual wristband printing logic
  }

  /**
   * Handles virtual printing (digital copies)
   * @param job - Print job data with destination
   */
  private async printVirtual(job: {
    jobId: string;
    content: string;
    destination?: string;
  }): Promise<void> {
    logger.info({ 
      jobId: job.jobId, 
      content: job.content,
      destination: job.destination 
    }, 'Creating virtual print copy');
    // TODO: Implement actual virtual printing logic
  }
}

// Start worker if this file is run directly
if (require.main === module) {
  const worker = new PrintWorker();
  
  worker.start().catch((error) => {
    logger.error({ error }, 'Print worker failed to start');
    process.exit(1);
  });

  // Graceful shutdown
  process.on('SIGINT', async () => {
    logger.info('SIGINT received, stopping print worker...');
    await worker.stop();
    process.exit(0);
  });

  process.on('SIGTERM', async () => {
    logger.info('SIGTERM received, stopping print worker...');
    await worker.stop();
    process.exit(0);
  });
}

export { PrintWorker };
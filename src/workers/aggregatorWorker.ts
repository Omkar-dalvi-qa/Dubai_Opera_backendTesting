import { connectRabbitMQ, consumeQueue } from '../config/rabbitmq';
import { logger } from '../config/logger';
import { AggregatorTaskMessage, AggregatorData } from '../types';

/**
 * Aggregator Worker for enterprise background processing
 * Handles external API integrations, data synchronization, and batch processing
 * Processes messages from the aggregator_sync queue
 */
class AggregatorWorker {

  /**
   * Starts the aggregator worker
   * Connects to RabbitMQ and begins consuming messages
   * @throws {Error} If worker fails to start
   */
  async start(): Promise<void> {
    try {
      await connectRabbitMQ();
      // Worker started
      
      logger.info('Aggregator worker started');

      // Consume aggregator queue
      await consumeQueue('aggregator_sync', async (message) => {
        await this.processAggregatorTask(message as unknown as AggregatorTaskMessage);
      });

    } catch (error) {
      logger.error({ error }, 'Failed to start aggregator worker');
      throw new Error('Aggregator worker startup failed');
    }
  }

  /**
   * Stops the aggregator worker gracefully
   */
  async stop(): Promise<void> {
    // Worker stopped
    logger.info('Aggregator worker stopped');
  }

  /**
   * Processes aggregator tasks from the queue
   * @param message - Task message from queue
   * @throws {Error} If task processing fails
   */
  private async processAggregatorTask(message: AggregatorTaskMessage): Promise<void> {
    try {
      const task = message;

      logger.info({ 
        taskId: task.taskId, 
        type: task.type 
      }, 'Processing aggregator task');

      switch (task.type) {
        case 'sync_data':
          await this.syncExternalData(task.data);
          break;
        case 'process_batch':
          await this.processBatch(task.data);
          break;
        case 'update_mappings':
          await this.updateMappings(task.data);
          break;
        default:
          logger.warn({ type: task.type }, 'Unknown aggregator task type');
      }

      logger.info({ taskId: task.taskId }, 'Aggregator task completed');
    } catch (error) {
      logger.error({ error }, 'Aggregator task failed');
      throw error;
    }
  }

  /**
   * Synchronizes external data with internal systems
   * @param data - Sync data payload
   */
  private async syncExternalData(data: AggregatorData): Promise<void> {
    const syncData = data as any;
    logger.info({ source: syncData.source }, 'Syncing external data');
    // TODO: Implement actual sync logic
  }

  /**
   * Processes batch operations
   * @param data - Batch data payload
   */
  private async processBatch(data: AggregatorData): Promise<void> {
    const batchData = data;
    logger.info({ batchSize: batchData.items?.length }, 'Processing batch');
    // TODO: Implement actual batch processing logic
  }

  /**
   * Updates system mappings
   * @param data - Mapping update payload
   */
  private async updateMappings(data: AggregatorData): Promise<void> {
    const mappingData = data as any;
    logger.info({ mappingType: mappingData.mappingType }, 'Updating mappings');
    // TODO: Implement actual mapping update logic
  }
}

// Start worker if this file is run directly
if (require.main === module) {
  const worker = new AggregatorWorker();
  
  worker.start().catch((error) => {
    logger.error({ error }, 'Aggregator worker failed to start');
    process.exit(1);
  });

  // Graceful shutdown
  process.on('SIGINT', async () => {
    logger.info('SIGINT received, stopping aggregator worker...');
    await worker.stop();
    process.exit(0);
  });

  process.on('SIGTERM', async () => {
    logger.info('SIGTERM received, stopping aggregator worker...');
    await worker.stop();
    process.exit(0);
  });
}

export { AggregatorWorker };
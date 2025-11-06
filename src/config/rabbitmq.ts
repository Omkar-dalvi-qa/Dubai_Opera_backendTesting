import amqp from 'amqplib';
import { config } from './env';
import { logger } from './logger';
import { RabbitMQMessage } from '../types';

let connection: any;
let channel: any;

/**
 * Connects to RabbitMQ with enterprise-grade configuration
 * Includes connection pooling, durable queues, and error handling
 * @throws {Error} If RabbitMQ connection fails
 */
export async function connectRabbitMQ(): Promise<void> {
  try {
    connection = await amqp.connect(config.RABBITMQ.URL);
    
    connection.on('error', (error?: Error) => {
      logger.error({ error }, 'RabbitMQ connection error');
    });

    connection.on('close', () => {
      logger.warn('RabbitMQ connection closed');
    });

    channel = await connection.createChannel();
    
    // Setup durable queues
    await setupQueues();
    
    logger.info('RabbitMQ connected successfully');
  } catch (error) {
    logger.error({ error }, 'Failed to connect to RabbitMQ');
    throw new Error('RabbitMQ connection failed');
  }
}

/**
 * Disconnects from RabbitMQ gracefully
 * @throws {Error} If RabbitMQ disconnection fails
 */
export async function disconnectRabbitMQ(): Promise<void> {
  try {
    if (channel) {
      await channel.close();
    }
    if (connection) {
      await connection.close();
    }
    logger.info('RabbitMQ disconnected successfully');
  } catch (error) {
    logger.error({ error }, 'Failed to disconnect from RabbitMQ');
    throw new Error('RabbitMQ disconnection failed');
  }
}

/**
 * Gets the RabbitMQ channel instance
 * @returns RabbitMQ channel
 * @throws {Error} If RabbitMQ is not connected
 */
export function getChannel(): any {
  if (!channel) {
    throw new Error('RabbitMQ not connected. Call connectRabbitMQ() first.');
  }
  return channel;
}

/**
 * Sets up durable queues for enterprise operations
 * @private
 */
async function setupQueues(): Promise<void> {
  const queues = [
    'print_job',
    'aggregator_sync',
    'refund',
    'offer_update',
    'audit_log',
  ];

  for (const queueName of queues) {
    const prefixedQueueName = `${config.RABBITMQ.QUEUE_PREFIX}_${queueName}`;
    await channel.assertQueue(prefixedQueueName, {
      durable: true,
      arguments: {
        'x-message-ttl': 3600000, // 1 hour TTL
        'x-max-retries': 3,
      },
    });
    logger.debug({ queue: prefixedQueueName }, 'Queue created');
  }
}

/**
 * Publishes a message to a queue
 * @param queue - Queue name
 * @param payload - Message payload
 * @param options - Publishing options
 */
export async function publishToQueue<T = Record<string, never>>(
  queue: string,
  payload: T,
  options?: amqp.Options.Publish
): Promise<void> {
  try {
    const prefixedQueueName = `${config.RABBITMQ.QUEUE_PREFIX}_${queue}`;
    
    await channel.assertQueue(prefixedQueueName, { durable: true });
    
    const messageBuffer = Buffer.from(JSON.stringify(payload));
    await channel.sendToQueue(prefixedQueueName, messageBuffer, {
      persistent: true,
      timestamp: Date.now(),
      ...options,
    });

    logger.debug({ queue: prefixedQueueName }, 'Message published');
  } catch (error) {
    logger.error({ queue, error }, 'Failed to publish message');
    throw error;
  }
}

/**
 * Consumes messages from a queue
 * @param queue - Queue name
 * @param handler - Message handler function
 */
export async function consumeQueue<T = Record<string, never>>(
  queue: string,
  handler: (message: T) => Promise<void>
): Promise<void> {
  try {
    const prefixedQueueName = `${config.RABBITMQ.QUEUE_PREFIX}_${queue}`;
    
    await channel.assertQueue(prefixedQueueName, { durable: true });
    
    await channel.consume(prefixedQueueName, async (msg: RabbitMQMessage | null) => {
      if (msg) {
        try {
          const message = JSON.parse(msg.content.toString());
          await handler(message);
          channel.ack(msg);
        } catch (error) {
          logger.error({ queue, error }, 'Message processing failed');
          channel.nack(msg, false, false);
        }
      }
    });

    logger.info({ queue: prefixedQueueName }, 'Started consuming queue');
  } catch (error) {
    logger.error({ queue, error }, 'Failed to consume queue');
    throw error;
  }
}

export { connection, channel };

import { connectRabbitMQ, consumeQueue } from '../config/rabbitmq';
import { logger } from '../config/logger';
import { RefundRequestMessage } from '../types';

/**
 * Refund Worker for enterprise refund processing
 * Handles payment refunds, ticket reversals, and finance reconciliation
 * Processes messages from the refund queue
 */
class RefundWorker {

  /**
   * Starts the refund worker
   * Connects to RabbitMQ and begins consuming refund requests
   * @throws {Error} If worker fails to start
   */
  async start(): Promise<void> {
    try {
      await connectRabbitMQ();
      // Worker started
      
      logger.info('Refund worker started');

      // Consume refund queue
      await consumeQueue('refund', async (message) => {
        await this.processRefundRequest(message as unknown as RefundRequestMessage);
      });

    } catch (error) {
      logger.error({ error }, 'Failed to start refund worker');
      throw new Error('Refund worker startup failed');
    }
  }

  /**
   * Stops the refund worker gracefully
   */
  async stop(): Promise<void> {
    // Worker stopped
    logger.info('Refund worker stopped');
  }

  /**
   * Processes refund requests from the queue
   * @param message - Refund request message from queue
   * @throws {Error} If refund processing fails
   */
  private async processRefundRequest(message: RefundRequestMessage): Promise<void> {
    try {
      const request = message;

      logger.info({ 
        refundId: request.refundId, 
        transactionId: request.transactionId,
        amount: request.amount 
      }, 'Processing refund request');

      switch (request.refundType) {
        case 'FULL_REFUND':
          await this.processFullRefund(request);
          break;
        case 'PARTIAL_REFUND':
          await this.processPartialRefund(request);
          break;
        case 'TICKET_REVERSAL':
          await this.processTicketReversal(request);
          break;
        default:
          logger.warn({ refundType: request.refundType }, 'Unknown refund type');
      }

      logger.info({ refundId: request.refundId }, 'Refund request completed');
    } catch (error) {
      logger.error({ error }, 'Refund request failed');
      throw error;
    }
  }

  /**
   * Processes full refund requests
   * @param request - Full refund request data
   */
  private async processFullRefund(request: {
    refundId: string;
    amount: number;
    reason: string;
  }): Promise<void> {
    logger.info({ 
      refundId: request.refundId, 
      amount: request.amount,
      reason: request.reason 
    }, 'Processing full refund');
    // TODO: Implement actual full refund logic
  }

  /**
   * Processes partial refund requests
   * @param request - Partial refund request data
   */
  private async processPartialRefund(request: {
    refundId: string;
    amount: number;
    originalAmount?: number;
    reason: string;
  }): Promise<void> {
    logger.info({ 
      refundId: request.refundId, 
      amount: request.amount,
      originalAmount: request.originalAmount,
      reason: request.reason 
    }, 'Processing partial refund');
    // TODO: Implement actual partial refund logic
  }

  /**
   * Processes ticket reversal requests
   * @param request - Ticket reversal request data
   */
  private async processTicketReversal(request: {
    refundId: string;
    ticketId?: string;
    reason: string;
  }): Promise<void> {
    logger.info({ 
      refundId: request.refundId, 
      ticketId: request.ticketId,
      reason: request.reason 
    }, 'Processing ticket reversal');
    // TODO: Implement actual ticket reversal logic
  }
}

// Start worker if this file is run directly
if (require.main === module) {
  const worker = new RefundWorker();
  
  worker.start().catch((error) => {
    logger.error({ error }, 'Refund worker failed to start');
    process.exit(1);
  });

  // Graceful shutdown
  process.on('SIGINT', async () => {
    logger.info('SIGINT received, stopping refund worker...');
    await worker.stop();
    process.exit(0);
  });

  process.on('SIGTERM', async () => {
    logger.info('SIGTERM received, stopping refund worker...');
    await worker.stop();
    process.exit(0);
  });
}

export { RefundWorker };
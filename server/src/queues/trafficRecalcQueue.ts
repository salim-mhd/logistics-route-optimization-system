import amqp, { Channel, ChannelModel, ConsumeMessage } from 'amqplib';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { SOCKET_EVENTS } from '../config/socket';
import { eventBus } from '../utils/eventBus';

export interface TrafficRecalcJob {
  jobId: string;
  routeIds: string[];
  reason?: string;
  triggeredBy: string;
  enqueuedAt: string;
}

type JobProcessor = (job: TrafficRecalcJob) => Promise<void>;

/**
 * RabbitMQ-backed traffic recalculation queue with graceful in-memory async fallback.
 * Guarantees non-blocking event-driven recalculations even in local environments without RabbitMQ.
 */
class TrafficRecalcQueue {
  private connection: ChannelModel | null = null;
  private channel: Channel | null = null;
  private rabbitReady = false;
  private processor: JobProcessor | null = null;
  private processedCount = 0;
  private failedCount = 0;
  private pendingMemoryJobs: TrafficRecalcJob[] = [];
  private processingMemory = false;

  registerProcessor(processor: JobProcessor): void {
    this.processor = processor;
  }

  async connect(): Promise<void> {
    if (!env.RABBITMQ_URL) {
      logger.info('RABBITMQ_URL not configured; using in-memory async queue fallback');
      return;
    }

    try {
      const connection = await amqp.connect(env.RABBITMQ_URL);
      const channel = await connection.createChannel();
      const queueName = env.RABBITMQ_QUEUE_TRAFFIC;
      const dlqName = `${queueName}.dlq`;

      await channel.assertQueue(dlqName, { durable: true });
      await channel.assertQueue(queueName, {
        durable: true,
        arguments: {
          'x-dead-letter-exchange': '',
          'x-dead-letter-routing-key': dlqName,
        },
      });
      await channel.prefetch(1);

      connection.on('error', (err: Error) => {
        this.rabbitReady = false;
        logger.warn('RabbitMQ error; using in-memory queue fallback', { error: err.message });
      });

      connection.on('close', () => {
        this.rabbitReady = false;
        logger.warn('RabbitMQ connection closed');
      });

      await channel.consume(queueName, async (msg: ConsumeMessage | null) => {
        if (!msg) return;
        try {
          const job = JSON.parse(msg.content.toString()) as TrafficRecalcJob;
          if (this.processor) {
            await this.processor(job);
          }
          this.processedCount++;
          channel.ack(msg);
          eventBus.publish(SOCKET_EVENTS.QUEUE_JOB_PROCESSED, {
            jobId: job.jobId,
            backend: 'rabbitmq',
            routeIds: job.routeIds,
          });
        } catch (err) {
          this.failedCount++;
          logger.error('Failed processing RabbitMQ traffic recalculation job', {
            error: err instanceof Error ? err.message : String(err),
          });
          channel.nack(msg, false, false); // route to DLQ
        }
      });

      this.connection = connection;
      this.channel = channel;
      this.rabbitReady = true;
      logger.info('RabbitMQ traffic recalculation queue connected', { queue: queueName });
    } catch (err) {
      logger.warn('RabbitMQ unavailable; falling back to in-memory async queue', {
        error: err instanceof Error ? err.message : String(err),
      });
      this.rabbitReady = false;
    }
  }

  async enqueue(job: TrafficRecalcJob): Promise<{ backend: 'rabbitmq' | 'memory-fallback'; queued: true }> {
    if (this.channel && this.rabbitReady) {
      this.channel.sendToQueue(
        env.RABBITMQ_QUEUE_TRAFFIC,
        Buffer.from(JSON.stringify(job)),
        { persistent: true }
      );
      return { backend: 'rabbitmq', queued: true };
    }

    this.pendingMemoryJobs.push(job);
    this.drainMemoryQueue();
    return { backend: 'memory-fallback', queued: true };
  }

  private drainMemoryQueue(): void {
    if (this.processingMemory) return;
    this.processingMemory = true;

    setImmediate(async () => {
      try {
        while (this.pendingMemoryJobs.length > 0) {
          const job = this.pendingMemoryJobs.shift()!;
          try {
            if (this.processor) {
              await this.processor(job);
            }
            this.processedCount++;
            eventBus.publish(SOCKET_EVENTS.QUEUE_JOB_PROCESSED, {
              jobId: job.jobId,
              backend: 'memory-fallback',
              routeIds: job.routeIds,
            });
          } catch (err) {
            this.failedCount++;
            logger.error('In-memory traffic recalculation job failed', {
              jobId: job.jobId,
              error: err instanceof Error ? err.message : String(err),
            });
          }
        }
      } finally {
        this.processingMemory = false;
      }
    });
  }

  getStatus() {
    return {
      backend: this.rabbitReady ? 'rabbitmq' : 'memory-fallback',
      rabbitConnected: this.rabbitReady,
      queueName: env.RABBITMQ_QUEUE_TRAFFIC,
      pendingMemoryJobs: this.pendingMemoryJobs.length,
      processedCount: this.processedCount,
      failedCount: this.failedCount,
    };
  }

  async close(): Promise<void> {
    if (this.channel) {
      await this.channel.close().catch(() => undefined);
      this.channel = null;
    }
    if (this.connection) {
      await this.connection.close().catch(() => undefined);
      this.connection = null;
    }
    this.rabbitReady = false;
  }
}

export const trafficRecalcQueue = new TrafficRecalcQueue();

import http from 'http';
import { createApp } from './app';
import { cacheService } from './config/cache';
import { connectDatabase, disconnectDatabase } from './config/database';
import { env } from './config/env';
import { logger } from './config/logger';
import { initSocket } from './config/socket';
import { trafficRecalcQueue } from './queues/trafficRecalcQueue';
import { deliveryService } from './services/deliveryService';

async function bootstrap(): Promise<void> {
  await connectDatabase();
  await cacheService.connect();

  // Register asynchronous background worker for traffic recalculation jobs
  trafficRecalcQueue.registerProcessor(async (job) => {
    logger.info('Processing traffic recalculation job', {
      jobId: job.jobId,
      routeCount: job.routeIds.length,
      triggeredBy: job.triggeredBy,
    });
    await deliveryService.recalculatePendingDeliveries();
  });
  await trafficRecalcQueue.connect();

  const app = createApp();
  const server = http.createServer(app);
  initSocket(server);

  server.listen(env.PORT, () => {
    logger.info(`Logistics Route Optimization API listening on http://localhost:${env.PORT}`);
  });

  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await trafficRecalcQueue.close();
      await cacheService.disconnect();
      await disconnectDatabase();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.error('Fatal bootstrap error', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});

import { Request, Response } from 'express';
import { cacheService } from '../config/cache';
import { getDatabaseStatus } from '../config/database';
import { getSocketStats } from '../config/socket';
import { trafficRecalcQueue } from '../queues/trafficRecalcQueue';

export function getHealth(_req: Request, res: Response): void {
  const db = getDatabaseStatus();
  const isHealthy = db.readyState === 1;
  const mem = process.memoryUsage();

  res.status(isHealthy ? 200 : 503).json({
    success: isHealthy,
    data: {
      status: isHealthy ? 'healthy' : 'degraded',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      services: {
        database: db,
        cache: cacheService.getStatus(),
        queue: trafficRecalcQueue.getStatus(),
        socket: getSocketStats(),
      },
      memory: {
        rssMb: Math.round((mem.rss / 1024 / 1024) * 100) / 100,
        heapUsedMb: Math.round((mem.heapUsed / 1024 / 1024) * 100) / 100,
      },
    },
  });
}

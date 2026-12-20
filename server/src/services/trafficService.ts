import crypto from 'crypto';
import { Types } from 'mongoose';
import { cacheService } from '../config/cache';
import { SOCKET_EVENTS } from '../config/socket';
import { trafficRecalcQueue } from '../queues/trafficRecalcQueue';
import { hubRepository } from '../repositories/hubRepository';
import { routeRepository } from '../repositories/routeRepository';
import { trafficLogRepository } from '../repositories/trafficLogRepository';
import { AppError } from '../utils/AppError';
import { eventBus } from '../utils/eventBus';
import { deliveryService } from './deliveryService';

export interface SingleTrafficUpdate {
  routeId?: string;
  sourceHub?: string;
  destinationHub?: string;
  trafficMultiplier?: number;
  isBlocked?: boolean;
  reason?: string;
}

export class TrafficService {
  async updateTraffic(updates: SingleTrafficUpdate[], actor = 'system') {
    if (!updates || updates.length === 0) {
      throw AppError.badRequest('At least one traffic update entry is required');
    }

    const changedRoutes = [];
    const logEntries = [];

    for (const item of updates) {
      let existing = null;
      if (item.routeId) {
        existing = await routeRepository.findById(item.routeId);
      } else if (item.sourceHub && item.destinationHub) {
        const [src, dst] = await Promise.all([
          hubRepository.findByIdOrCode(item.sourceHub),
          hubRepository.findByIdOrCode(item.destinationHub),
        ]);
        if (src && dst) {
          existing = await routeRepository.findByPair(String(src._id), String(dst._id));
        }
      }

      if (!existing) {
        throw AppError.notFound(
          item.routeId
            ? `Route '${item.routeId}' not found`
            : `Route '${item.sourceHub} → ${item.destinationHub}' not found`,
          'ROUTE_NOT_FOUND'
        );
      }

      const prevMultiplier = existing.trafficMultiplier;
      const prevBlocked = existing.isBlocked;
      const nextMultiplier = item.trafficMultiplier ?? prevMultiplier;
      const nextBlocked = item.isBlocked ?? prevBlocked;
      const reason = item.reason ?? existing.reason ?? '';

      const updated = await routeRepository.updateById(String(existing._id), {
        trafficMultiplier: nextMultiplier,
        isBlocked: nextBlocked,
        reason,
        lastUpdatedBy: actor,
      });

      if (updated) {
        changedRoutes.push(updated.toJSON());
        logEntries.push({
          routeId: updated._id as Types.ObjectId,
          previousMultiplier: prevMultiplier,
          newMultiplier: nextMultiplier,
          previousBlocked: prevBlocked,
          newBlocked: nextBlocked,
          reason,
          updatedBy: actor,
        });
      }
    }

    // Invalidate cached paths, top-k, and cycle analysis
    await cacheService.invalidateAllRoutingCaches();

    // Immediately recalculate pending deliveries so the API response reflects updated delivery state
    const recalculation = await deliveryService.recalculatePendingDeliveries();

    // Persist audit logs
    await Promise.all(
      logEntries.map((entry) =>
        trafficLogRepository.create({
          ...entry,
          recalculatedDeliveries: recalculation.updatedCount,
          unreachableDeliveries: recalculation.unreachableCount,
        })
      )
    );

    const routeIds = changedRoutes.map((r) => String(r.id));

    // Enqueue background verification / downstream event via RabbitMQ (or memory fallback)
    const queueDispatch = await trafficRecalcQueue.enqueue({
      jobId: `job-${crypto.randomBytes(4).toString('hex')}`,
      routeIds,
      reason: updates[0]?.reason,
      triggeredBy: actor,
      enqueuedAt: new Date().toISOString(),
    });

    // Broadcast live Socket.IO event via internal event bus
    eventBus.publish(SOCKET_EVENTS.TRAFFIC_UPDATED, {
      routeIds,
      updatedRoutes: changedRoutes,
      recalculation: {
        totalEvaluated: recalculation.totalEvaluated,
        updatedCount: recalculation.updatedCount,
        reroutedCount: recalculation.reroutedCount,
        unreachableCount: recalculation.unreachableCount,
      },
      queue: queueDispatch,
      actor,
    });

    return {
      updatedRoutes: changedRoutes,
      recalculation,
      queue: queueDispatch,
    };
  }

  async getRecentLogs(limit = 20) {
    const logs = await trafficLogRepository.findRecent(Math.min(limit, 100));
    return logs.map((l) => l.toJSON());
  }
}

export const trafficService = new TrafficService();

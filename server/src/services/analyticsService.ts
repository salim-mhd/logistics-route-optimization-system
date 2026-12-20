import { CycleDetectionResult, detectCycles } from '../algorithms/cycleDetection';
import { findTopKFastestRoutes, TopKRoutesResult } from '../algorithms/topKRoutes';
import { cacheService } from '../config/cache';
import { env } from '../config/env';
import { SOCKET_EVENTS } from '../config/socket';
import { deliveryRepository } from '../repositories/deliveryRepository';
import { hubRepository } from '../repositories/hubRepository';
import { routeRepository } from '../repositories/routeRepository';
import { eventBus } from '../utils/eventBus';
import { loadGraphSnapshot } from './graphDataLoader';

export class AnalyticsService {
  async getTopFastestRoutes(k = 5): Promise<TopKRoutesResult & { cached: boolean }> {
    const limit = Math.max(1, Math.min(k, 50));
    const cacheKey = `top-routes:${limit}`;
    const cached = await cacheService.get<TopKRoutesResult>(cacheKey);
    if (cached) {
      return { ...cached, cached: true };
    }

    const { hubs, routes } = await loadGraphSnapshot();
    const result = findTopKFastestRoutes(hubs, routes, limit);

    await cacheService.set(cacheKey, result, env.CACHE_TTL_TOP_ROUTES);
    return { ...result, cached: false };
  }

  async detectRouteCycles(includeBlocked = false): Promise<CycleDetectionResult & { cached: boolean }> {
    const cacheKey = `cycles:${includeBlocked ? 'all' : 'active'}`;
    const cached = await cacheService.get<CycleDetectionResult>(cacheKey);
    if (cached) {
      return { ...cached, cached: true };
    }

    const { hubs, routes } = await loadGraphSnapshot();
    const result = detectCycles(hubs, routes, { includeBlocked });

    await cacheService.set(cacheKey, result, env.CACHE_TTL_CYCLES);

    if (result.hasCycles) {
      eventBus.publish(SOCKET_EVENTS.CYCLES_DETECTED, {
        totalCycles: result.totalCycles,
        affectedHubCodes: result.affectedHubCodes,
      });
    }

    return { ...result, cached: false };
  }

  async getSummary() {
    const [totalHubs, routeStats, deliveryCounts, cycles, topRoutes] = await Promise.all([
      hubRepository.countActive(),
      routeRepository.getNetworkStats(),
      deliveryRepository.countByStatus(),
      this.detectRouteCycles(false),
      this.getTopFastestRoutes(5),
    ]);

    return {
      totalHubs,
      totalRoutes: routeStats.totalRoutes,
      blockedRoutes: routeStats.blockedRoutes,
      activeRoutes: routeStats.totalRoutes - routeStats.blockedRoutes,
      avgTrafficMultiplier: routeStats.avgTrafficMultiplier,
      deliveries: deliveryCounts,
      cycleCount: cycles.totalCycles,
      affectedHubCodes: cycles.affectedHubCodes,
      fastestRoute: topRoutes.routes[0] ?? null,
    };
  }
}

export const analyticsService = new AnalyticsService();

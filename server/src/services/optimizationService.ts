import { DijkstraResult, RouteSegment, findShortestPath } from '../algorithms/dijkstra';
import { cacheService } from '../config/cache';
import { env } from '../config/env';
import { hubRepository } from '../repositories/hubRepository';
import { AppError } from '../utils/AppError';
import { round2 } from '../utils/costFormula';
import { loadGraphSnapshot } from './graphDataLoader';

export interface OptimizeQuery {
  source: string;
  destination: string;
  stops?: string[];
  applyTraffic?: boolean;
}

export interface MultiStopOptimizeResult extends DijkstraResult {
  cached: boolean;
  stops: Array<{ id: string; code: string; name: string; city: string }>;
  failedLeg?: { from: string; to: string };
}

export class OptimizationService {
  async optimizeRoute(query: OptimizeQuery): Promise<MultiStopOptimizeResult> {
    const applyTraffic = query.applyTraffic ?? true;
    const rawStops = (query.stops ?? []).map((s) => s.trim()).filter(Boolean);

    if (rawStops.length > 10) {
      throw AppError.badRequest('A maximum of 10 intermediate stops is supported');
    }

    const waypointQueries = [query.source, ...rawStops, query.destination];
    const resolvedWaypoints = await Promise.all(
      waypointQueries.map((identifier) => hubRepository.findByIdOrCode(identifier))
    );

    resolvedWaypoints.forEach((hub, idx) => {
      if (!hub) {
        const label =
          idx === 0
            ? 'Source'
            : idx === resolvedWaypoints.length - 1
            ? 'Destination'
            : `Stop #${idx}`;
        throw AppError.notFound(
          `${label} hub '${waypointQueries[idx]}' not found`,
          'HUB_NOT_FOUND'
        );
      }
    });

    const validWaypoints = resolvedWaypoints.map((h) => ({
      id: String(h!._id),
      code: h!.code,
      name: h!.name,
      city: h!.city,
    }));

    const cacheKey = `optimize:${validWaypoints.map((w) => w.id).join('>')}:${applyTraffic ? 'live' : 'base'}`;
    const cached = await cacheService.get<Omit<MultiStopOptimizeResult, 'cached'>>(cacheKey);
    if (cached) {
      return { ...cached, cached: true };
    }

    const { hubs, routes } = await loadGraphSnapshot();
    const stopHubs = validWaypoints.slice(1, -1);

    // Single-leg fast path (no intermediate stops)
    if (stopHubs.length === 0) {
      const single = findShortestPath(
        hubs,
        routes,
        validWaypoints[0].id,
        validWaypoints[1].id,
        { applyTraffic }
      );
      const payload: Omit<MultiStopOptimizeResult, 'cached'> = {
        ...single,
        stops: [],
      };
      await cacheService.set(cacheKey, payload, env.CACHE_TTL_OPTIMIZE);
      return { ...payload, cached: false };
    }

    // Multi-stop path: compute optimal Dijkstra path for each consecutive leg
    const startTime = performance.now();
    const combinedPath: Array<{ id: string; code: string; name: string; city: string }> = [];
    const combinedHubIds: string[] = [];
    const combinedRouteIds: string[] = [];
    const combinedSegments: RouteSegment[] = [];

    let totalCost = 0;
    let baseCost = 0;
    let totalDistance = 0;
    let totalTravelTime = 0;
    let totalFuelCost = 0;
    let visitedNodes = 0;
    let formula = '(distance × 0.4) + (travelTime × 0.4) + (fuelCost × 0.2)';

    for (let i = 0; i < validWaypoints.length - 1; i++) {
      const legSource = validWaypoints[i];
      const legDest = validWaypoints[i + 1];

      const leg = findShortestPath(hubs, routes, legSource.id, legDest.id, { applyTraffic });
      formula = leg.formula;
      visitedNodes += leg.visitedNodes;

      if (!leg.found) {
        const failedPayload: Omit<MultiStopOptimizeResult, 'cached'> = {
          found: false,
          algorithm: 'dijkstra',
          formula,
          applyTraffic,
          path: [],
          hubIds: [],
          routeIds: [],
          segments: [],
          totalCost: 0,
          baseCost: 0,
          totalDistance: 0,
          totalTravelTime: 0,
          totalFuelCost: 0,
          visitedNodes,
          executionTimeMs: round2(performance.now() - startTime),
          stops: stopHubs,
          failedLeg: { from: legSource.code, to: legDest.code },
        };
        await cacheService.set(cacheKey, failedPayload, env.CACHE_TTL_OPTIMIZE);
        return { ...failedPayload, cached: false };
      }

      if (i === 0) {
        combinedPath.push(...leg.path);
        combinedHubIds.push(...leg.hubIds);
      } else {
        // Avoid duplicating junction hub between consecutive legs
        combinedPath.push(...leg.path.slice(1));
        combinedHubIds.push(...leg.hubIds.slice(1));
      }

      combinedRouteIds.push(...leg.routeIds);
      combinedSegments.push(...leg.segments);
      totalCost += leg.totalCost;
      baseCost += leg.baseCost;
      totalDistance += leg.totalDistance;
      totalTravelTime += leg.totalTravelTime;
      totalFuelCost += leg.totalFuelCost;
    }

    const payload: Omit<MultiStopOptimizeResult, 'cached'> = {
      found: true,
      algorithm: 'dijkstra',
      formula,
      applyTraffic,
      path: combinedPath,
      hubIds: combinedHubIds,
      routeIds: combinedRouteIds,
      segments: combinedSegments,
      totalCost: round2(totalCost),
      baseCost: round2(baseCost),
      totalDistance: round2(totalDistance),
      totalTravelTime: round2(totalTravelTime),
      totalFuelCost: round2(totalFuelCost),
      visitedNodes,
      executionTimeMs: round2(performance.now() - startTime),
      stops: stopHubs,
    };

    await cacheService.set(cacheKey, payload, env.CACHE_TTL_OPTIMIZE);
    return { ...payload, cached: false };
  }
}

export const optimizationService = new OptimizationService();

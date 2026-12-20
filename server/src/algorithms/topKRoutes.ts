import { calculateEffectiveCost, calculateEffectiveTravelTime } from '../utils/costFormula';
import { MaxHeap } from './MinHeap';
import { GraphHub, GraphRoute } from './types';

export interface RankedRoute {
  rank: number;
  routeId: string;
  sourceHub: { id: string; code: string; name: string; city: string };
  destinationHub: { id: string; code: string; name: string; city: string };
  distance: number;
  travelTime: number;
  effectiveTravelTime: number;
  fuelCost: number;
  trafficMultiplier: number;
  effectiveCost: number;
  baseCost: number;
  isBlocked: boolean;
}

export interface TopKRoutesResult {
  k: number;
  algorithm: 'bounded-max-heap';
  complexity: string;
  evaluatedRoutes: number;
  skippedBlockedRoutes: number;
  heapOperations: number;
  routes: RankedRoute[];
}

interface HeapCandidate {
  route: GraphRoute;
  effectiveTravelTime: number;
  effectiveCost: number;
  baseCost: number;
}

/**
 * Finds the Top K fastest active unblocked delivery routes using a bounded Max-Heap of size K.
 *
 * Why Max-Heap for Top-K fastest (smallest effectiveTravelTime)?
 * We keep at most K fastest candidates in the heap. The slowest of the K best sits at the root.
 * Each new edge only replaces the root when it is strictly faster, yielding:
 *   Time:  O(E log K) — optimal when K << E (e.g. Top 5 out of 1M+ routes)
 *   Space: O(K)
 */
export function findTopKFastestRoutes(
  hubs: GraphHub[],
  routes: GraphRoute[],
  k = 5
): TopKRoutesResult {
  const limit = Math.max(1, Math.min(k, 50));
  const hubMap = new Map<string, GraphHub>();
  for (const h of hubs) {
    hubMap.set(h.id, h);
  }

  // Max-Heap ordered by effectiveTravelTime (tie-break by effectiveCost)
  const maxHeap = new MaxHeap<HeapCandidate>((a, b) => {
    if (a.effectiveTravelTime !== b.effectiveTravelTime) {
      return a.effectiveTravelTime - b.effectiveTravelTime;
    }
    return a.effectiveCost - b.effectiveCost;
  });

  let evaluatedRoutes = 0;
  let skippedBlockedRoutes = 0;

  for (const route of routes) {
    if (route.isActive === false) continue;
    if (route.isBlocked) {
      skippedBlockedRoutes++;
      continue;
    }

    evaluatedRoutes++;
    const effectiveTravelTime = calculateEffectiveTravelTime(
      route.travelTime,
      route.trafficMultiplier
    );
    const effectiveCost = calculateEffectiveCost(
      {
        distance: route.distance,
        travelTime: route.travelTime,
        fuelCost: route.fuelCost,
        trafficMultiplier: route.trafficMultiplier,
      },
      true
    );
    const baseCost = calculateEffectiveCost(
      {
        distance: route.distance,
        travelTime: route.travelTime,
        fuelCost: route.fuelCost,
      },
      false
    );

    const candidate: HeapCandidate = { route, effectiveTravelTime, effectiveCost, baseCost };

    if (maxHeap.size < limit) {
      maxHeap.push(candidate);
    } else {
      const slowestBest = maxHeap.peek()!;
      const isFaster =
        candidate.effectiveTravelTime < slowestBest.effectiveTravelTime ||
        (candidate.effectiveTravelTime === slowestBest.effectiveTravelTime &&
          candidate.effectiveCost < slowestBest.effectiveCost);

      if (isFaster) {
        maxHeap.pop();
        maxHeap.push(candidate);
      }
    }
  }

  // Drain max-heap and reverse to return fastest-first ascending order
  const drained: HeapCandidate[] = [];
  while (!maxHeap.isEmpty()) {
    drained.push(maxHeap.pop()!);
  }
  drained.reverse();

  const ranked: RankedRoute[] = drained.map((item, idx) => {
    const src = hubMap.get(item.route.sourceHubId);
    const dst = hubMap.get(item.route.destinationHubId);
    return {
      rank: idx + 1,
      routeId: item.route.id,
      sourceHub: src ?? { id: item.route.sourceHubId, code: item.route.sourceHubId, name: '', city: '' },
      destinationHub: dst ?? { id: item.route.destinationHubId, code: item.route.destinationHubId, name: '', city: '' },
      distance: item.route.distance,
      travelTime: item.route.travelTime,
      effectiveTravelTime: item.effectiveTravelTime,
      fuelCost: item.route.fuelCost,
      trafficMultiplier: item.route.trafficMultiplier,
      effectiveCost: item.effectiveCost,
      baseCost: item.baseCost,
      isBlocked: item.route.isBlocked,
    };
  });

  return {
    k: limit,
    algorithm: 'bounded-max-heap',
    complexity: 'O(E log K) time, O(K) space',
    evaluatedRoutes,
    skippedBlockedRoutes,
    heapOperations: maxHeap.operations,
    routes: ranked,
  };
}

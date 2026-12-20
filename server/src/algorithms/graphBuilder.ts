import { calculateEffectiveCost, calculateEffectiveTravelTime } from '../utils/costFormula';
import { GraphRoute, WeightedEdge } from './types';

export interface BuildGraphOptions {
  includeBlocked?: boolean;
  includeInactive?: boolean;
  applyTraffic?: boolean;
}

export function buildAdjacencyList(
  routes: GraphRoute[],
  options: BuildGraphOptions = {}
): Map<string, WeightedEdge[]> {
  const { includeBlocked = false, includeInactive = false, applyTraffic = true } = options;
  const adjacency = new Map<string, WeightedEdge[]>();

  for (const route of routes) {
    if (!includeInactive && route.isActive === false) continue;
    if (!includeBlocked && route.isBlocked) continue;

    const effectiveTravelTime = calculateEffectiveTravelTime(
      route.travelTime,
      applyTraffic ? route.trafficMultiplier : 1
    );
    const baseCost = calculateEffectiveCost(
      { distance: route.distance, travelTime: route.travelTime, fuelCost: route.fuelCost },
      false
    );
    const effectiveCost = calculateEffectiveCost(
      {
        distance: route.distance,
        travelTime: route.travelTime,
        fuelCost: route.fuelCost,
        trafficMultiplier: route.trafficMultiplier,
      },
      applyTraffic
    );

    const edge: WeightedEdge = {
      routeId: route.id,
      from: route.sourceHubId,
      to: route.destinationHubId,
      distance: route.distance,
      travelTime: route.travelTime,
      effectiveTravelTime,
      fuelCost: route.fuelCost,
      trafficMultiplier: route.trafficMultiplier,
      baseCost,
      effectiveCost,
    };

    const existing = adjacency.get(route.sourceHubId);
    if (existing) {
      existing.push(edge);
    } else {
      adjacency.set(route.sourceHubId, [edge]);
    }
  }

  return adjacency;
}

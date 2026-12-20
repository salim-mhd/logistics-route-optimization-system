import { round2 } from '../utils/costFormula';
import { MinHeap } from './MinHeap';
import { buildAdjacencyList } from './graphBuilder';
import { GraphHub, GraphRoute, WeightedEdge } from './types';

export interface RouteSegment {
  routeId: string;
  sourceHubId: string;
  sourceHubCode: string;
  destinationHubId: string;
  destinationHubCode: string;
  distance: number;
  travelTime: number;
  effectiveTravelTime: number;
  fuelCost: number;
  trafficMultiplier: number;
  segmentCost: number;
  baseCost: number;
}

export interface DijkstraResult {
  found: boolean;
  algorithm: 'dijkstra';
  formula: string;
  applyTraffic: boolean;
  path: Array<{ id: string; code: string; name: string; city: string }>;
  hubIds: string[];
  routeIds: string[];
  segments: RouteSegment[];
  totalCost: number;
  baseCost: number;
  totalDistance: number;
  totalTravelTime: number;
  totalFuelCost: number;
  visitedNodes: number;
  executionTimeMs: number;
}

interface HeapNode {
  hubId: string;
  cost: number;
}

/**
 * Finds the shortest weighted path between sourceHubId and destinationHubId
 * using Dijkstra's algorithm with a binary MinHeap priority queue.
 * Blocked routes are strictly skipped.
 */
export function findShortestPath(
  hubs: GraphHub[],
  routes: GraphRoute[],
  sourceHubId: string,
  destinationHubId: string,
  options: { applyTraffic?: boolean } = {}
): DijkstraResult {
  const startTime = performance.now();
  const applyTraffic = options.applyTraffic ?? true;
  const formula = applyTraffic
    ? '(distance × 0.4) + (travelTime × trafficMultiplier × 0.4) + (fuelCost × 0.2)'
    : '(distance × 0.4) + (travelTime × 0.4) + (fuelCost × 0.2)';

  const hubMap = new Map<string, GraphHub>();
  for (const h of hubs) {
    hubMap.set(h.id, h);
  }

  // Edge case: same source and destination
  if (sourceHubId === destinationHubId) {
    const hub = hubMap.get(sourceHubId);
    return {
      found: Boolean(hub),
      algorithm: 'dijkstra',
      formula,
      applyTraffic,
      path: hub ? [hub] : [],
      hubIds: hub ? [hub.id] : [],
      routeIds: [],
      segments: [],
      totalCost: 0,
      baseCost: 0,
      totalDistance: 0,
      totalTravelTime: 0,
      totalFuelCost: 0,
      visitedNodes: hub ? 1 : 0,
      executionTimeMs: round2(performance.now() - startTime),
    };
  }

  const adjacency = buildAdjacencyList(routes, {
    includeBlocked: false,
    includeInactive: false,
    applyTraffic,
  });

  const distances = new Map<string, number>();
  const previousEdge = new Map<string, WeightedEdge>();
  const visited = new Set<string>();
  const heap = new MinHeap<HeapNode>((a, b) => a.cost - b.cost);

  distances.set(sourceHubId, 0);
  heap.push({ hubId: sourceHubId, cost: 0 });

  while (!heap.isEmpty()) {
    const current = heap.pop()!;
    if (visited.has(current.hubId)) continue;
    visited.add(current.hubId);

    // Early exit once destination is settled (guaranteed optimal for non-negative weights)
    if (current.hubId === destinationHubId) break;

    const bestKnown = distances.get(current.hubId) ?? Infinity;
    if (current.cost > bestKnown) continue;

    const edges = adjacency.get(current.hubId);
    if (!edges) continue;

    for (const edge of edges) {
      if (visited.has(edge.to)) continue;
      const newCost = current.cost + edge.effectiveCost;
      if (newCost < (distances.get(edge.to) ?? Infinity)) {
        distances.set(edge.to, newCost);
        previousEdge.set(edge.to, edge);
        heap.push({ hubId: edge.to, cost: newCost });
      }
    }
  }

  if (!distances.has(destinationHubId)) {
    return {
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
      visitedNodes: visited.size,
      executionTimeMs: round2(performance.now() - startTime),
    };
  }

  // Reconstruct optimal path backwards
  const reversedEdges: WeightedEdge[] = [];
  let cursor = destinationHubId;
  while (cursor !== sourceHubId) {
    const edge = previousEdge.get(cursor);
    if (!edge) break;
    reversedEdges.push(edge);
    cursor = edge.from;
  }
  reversedEdges.reverse();

  const hubIds: string[] = [sourceHubId];
  const routeIds: string[] = [];
  const segments: RouteSegment[] = [];

  let totalCost = 0;
  let baseCost = 0;
  let totalDistance = 0;
  let totalTravelTime = 0;
  let totalFuelCost = 0;

  for (const edge of reversedEdges) {
    hubIds.push(edge.to);
    routeIds.push(edge.routeId);
    totalCost += edge.effectiveCost;
    baseCost += edge.baseCost;
    totalDistance += edge.distance;
    totalTravelTime += edge.effectiveTravelTime;
    totalFuelCost += edge.fuelCost;

    const fromHub = hubMap.get(edge.from);
    const toHub = hubMap.get(edge.to);

    segments.push({
      routeId: edge.routeId,
      sourceHubId: edge.from,
      sourceHubCode: fromHub?.code ?? edge.from,
      destinationHubId: edge.to,
      destinationHubCode: toHub?.code ?? edge.to,
      distance: edge.distance,
      travelTime: edge.travelTime,
      effectiveTravelTime: edge.effectiveTravelTime,
      fuelCost: edge.fuelCost,
      trafficMultiplier: edge.trafficMultiplier,
      segmentCost: edge.effectiveCost,
      baseCost: edge.baseCost,
    });
  }

  const path = hubIds.map((id) => {
    const hub = hubMap.get(id);
    return hub ?? { id, code: id, name: id, city: '' };
  });

  return {
    found: true,
    algorithm: 'dijkstra',
    formula,
    applyTraffic,
    path,
    hubIds,
    routeIds,
    segments,
    totalCost: round2(totalCost),
    baseCost: round2(baseCost),
    totalDistance: round2(totalDistance),
    totalTravelTime: round2(totalTravelTime),
    totalFuelCost: round2(totalFuelCost),
    visitedNodes: visited.size,
    executionTimeMs: round2(performance.now() - startTime),
  };
}

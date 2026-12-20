import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { detectCycles } from '../src/algorithms/cycleDetection';
import { findShortestPath } from '../src/algorithms/dijkstra';
import { MaxHeap, MinHeap } from '../src/algorithms/MinHeap';
import { findTopKFastestRoutes } from '../src/algorithms/topKRoutes';
import { GraphHub, GraphRoute } from '../src/algorithms/types';
import { calculateEffectiveCost } from '../src/utils/costFormula';

const HUBS: GraphHub[] = [
  { id: 'A', code: 'A', name: 'Hub A', city: 'City A' },
  { id: 'B', code: 'B', name: 'Hub B', city: 'City B' },
  { id: 'C', code: 'C', name: 'Hub C', city: 'City C' },
  { id: 'D', code: 'D', name: 'Hub D', city: 'City D' },
  { id: 'E', code: 'E', name: 'Hub E', city: 'City E' },
];

describe('Effective Cost Formula', () => {
  it('computes (distance * 0.4) + (travelTime * 0.4) + (fuelCost * 0.2) when multiplier is 1', () => {
    const cost = calculateEffectiveCost({ distance: 100, travelTime: 50, fuelCost: 25, trafficMultiplier: 1 });
    assert.equal(cost, 65);
  });

  it('applies trafficMultiplier to travelTime for live cost calculation', () => {
    const cost = calculateEffectiveCost({ distance: 100, travelTime: 50, fuelCost: 25, trafficMultiplier: 2 });
    assert.equal(cost, 85); // 40 + 40 + 5
  });
});

describe('Binary Heap (MinHeap / MaxHeap)', () => {
  it('pops elements in ascending order from MinHeap', () => {
    const heap = new MinHeap<number>((a, b) => a - b);
    [42, 7, 19, 3, 25, 1].forEach((n) => heap.push(n));
    const out: number[] = [];
    while (!heap.isEmpty()) out.push(heap.pop()!);
    assert.deepEqual(out, [1, 3, 7, 19, 25, 42]);
  });

  it('pops elements in descending order from MaxHeap', () => {
    const heap = new MaxHeap<number>((a, b) => a - b);
    [42, 7, 19, 3, 25, 1].forEach((n) => heap.push(n));
    const out: number[] = [];
    while (!heap.isEmpty()) out.push(heap.pop()!);
    assert.deepEqual(out, [42, 25, 19, 7, 3, 1]);
  });
});

describe('Dijkstra Shortest Delivery Path', () => {
  const baseRoutes: GraphRoute[] = [
    { id: 'r1', sourceHubId: 'A', destinationHubId: 'B', distance: 100, travelTime: 60, fuelCost: 20, trafficMultiplier: 1, isBlocked: false },
    { id: 'r2', sourceHubId: 'B', destinationHubId: 'D', distance: 100, travelTime: 60, fuelCost: 20, trafficMultiplier: 1, isBlocked: false },
    { id: 'r3', sourceHubId: 'A', destinationHubId: 'C', distance: 150, travelTime: 90, fuelCost: 30, trafficMultiplier: 1, isBlocked: false },
    { id: 'r4', sourceHubId: 'C', destinationHubId: 'D', distance: 150, travelTime: 90, fuelCost: 30, trafficMultiplier: 1, isBlocked: false },
  ];

  it('finds the lowest effective cost path', () => {
    const result = findShortestPath(HUBS, baseRoutes, 'A', 'D');
    assert.equal(result.found, true);
    assert.deepEqual(result.hubIds, ['A', 'B', 'D']);
    assert.equal(result.totalCost, 136); // (40+24+4) * 2
  });

  it('dynamically reroutes when traffic increases on the optimal path', () => {
    const congested = baseRoutes.map((r) =>
      r.id === 'r1' ? { ...r, trafficMultiplier: 4.5 } : r
    );
    const result = findShortestPath(HUBS, congested, 'A', 'D');
    assert.equal(result.found, true);
    assert.deepEqual(result.hubIds, ['A', 'C', 'D']);
  });

  it('avoids blocked routes automatically', () => {
    const blocked = baseRoutes.map((r) =>
      r.id === 'r2' ? { ...r, isBlocked: true } : r
    );
    const result = findShortestPath(HUBS, blocked, 'A', 'D');
    assert.equal(result.found, true);
    assert.deepEqual(result.hubIds, ['A', 'C', 'D']);
  });

  it('reports found=false when destination is unreachable', () => {
    const allBlocked = baseRoutes.map((r) =>
      r.destinationHubId === 'D' ? { ...r, isBlocked: true } : r
    );
    const result = findShortestPath(HUBS, allBlocked, 'A', 'D');
    assert.equal(result.found, false);
    assert.deepEqual(result.hubIds, []);
  });
});

describe('DFS Cycle Detection', () => {
  it('detects A -> B -> C -> A cycle and returns affected hubs', () => {
    const cyclicRoutes: GraphRoute[] = [
      { id: 'c1', sourceHubId: 'A', destinationHubId: 'B', distance: 10, travelTime: 10, fuelCost: 5, trafficMultiplier: 1, isBlocked: false },
      { id: 'c2', sourceHubId: 'B', destinationHubId: 'C', distance: 10, travelTime: 10, fuelCost: 5, trafficMultiplier: 1, isBlocked: false },
      { id: 'c3', sourceHubId: 'C', destinationHubId: 'A', distance: 10, travelTime: 10, fuelCost: 5, trafficMultiplier: 1, isBlocked: false },
      { id: 'c4', sourceHubId: 'C', destinationHubId: 'D', distance: 10, travelTime: 10, fuelCost: 5, trafficMultiplier: 1, isBlocked: false },
    ];

    const result = detectCycles(HUBS, cyclicRoutes);
    assert.equal(result.hasCycles, true);
    assert.equal(result.totalCycles, 1);
    assert.deepEqual(result.affectedHubCodes.sort(), ['A', 'B', 'C']);
    assert.equal(result.cycles[0].label, 'A → B → C → A');
  });

  it('returns hasCycles=false when graph is acyclic or cycle edge is blocked', () => {
    const acyclicRoutes: GraphRoute[] = [
      { id: 'c1', sourceHubId: 'A', destinationHubId: 'B', distance: 10, travelTime: 10, fuelCost: 5, trafficMultiplier: 1, isBlocked: false },
      { id: 'c2', sourceHubId: 'B', destinationHubId: 'C', distance: 10, travelTime: 10, fuelCost: 5, trafficMultiplier: 1, isBlocked: false },
      { id: 'c3', sourceHubId: 'C', destinationHubId: 'A', distance: 10, travelTime: 10, fuelCost: 5, trafficMultiplier: 1, isBlocked: true },
    ];

    const result = detectCycles(HUBS, acyclicRoutes);
    assert.equal(result.hasCycles, false);
    assert.equal(result.totalCycles, 0);
  });
});

describe('Top K Fastest Routes (Bounded Max-Heap)', () => {
  it('returns top 5 fastest unblocked routes ordered by effectiveTravelTime', () => {
    const routes: GraphRoute[] = [
      { id: 'r1', sourceHubId: 'A', destinationHubId: 'B', distance: 10, travelTime: 120, fuelCost: 10, trafficMultiplier: 1, isBlocked: false },
      { id: 'r2', sourceHubId: 'A', destinationHubId: 'C', distance: 10, travelTime: 25, fuelCost: 10, trafficMultiplier: 1, isBlocked: false },
      { id: 'r3', sourceHubId: 'A', destinationHubId: 'D', distance: 10, travelTime: 10, fuelCost: 10, trafficMultiplier: 1, isBlocked: true }, // skipped
      { id: 'r4', sourceHubId: 'B', destinationHubId: 'C', distance: 10, travelTime: 40, fuelCost: 10, trafficMultiplier: 2, isBlocked: false }, // 80 eff
      { id: 'r5', sourceHubId: 'B', destinationHubId: 'D', distance: 10, travelTime: 30, fuelCost: 10, trafficMultiplier: 1, isBlocked: false },
      { id: 'r6', sourceHubId: 'C', destinationHubId: 'D', distance: 10, travelTime: 50, fuelCost: 10, trafficMultiplier: 1, isBlocked: false },
      { id: 'r7', sourceHubId: 'C', destinationHubId: 'E', distance: 10, travelTime: 15, fuelCost: 10, trafficMultiplier: 1, isBlocked: false },
      { id: 'r8', sourceHubId: 'D', destinationHubId: 'E', distance: 10, travelTime: 60, fuelCost: 10, trafficMultiplier: 1, isBlocked: false },
    ];

    const result = findTopKFastestRoutes(HUBS, routes, 5);
    assert.equal(result.routes.length, 5);
    assert.equal(result.skippedBlockedRoutes, 1);
    assert.deepEqual(
      result.routes.map((r) => r.routeId),
      ['r7', 'r2', 'r5', 'r6', 'r8']
    );
    assert.equal(result.routes[0].effectiveTravelTime, 15);
    assert.equal(result.routes[4].effectiveTravelTime, 60);
  });
});

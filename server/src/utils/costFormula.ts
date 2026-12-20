/**
 * Effective Cost Formula (Part 2 — Question 1):
 *   baseCost      = (distance × 0.4) + (travelTime × 0.4) + (fuelCost × 0.2)
 *   effectiveTime = travelTime × trafficMultiplier
 *   effectiveCost = (distance × 0.4) + (effectiveTime × 0.4) + (fuelCost × 0.2)
 *
 * When trafficMultiplier === 1, effectiveCost reduces identically to baseCost.
 */
export const COST_WEIGHTS = {
  DISTANCE: 0.4,
  TRAVEL_TIME: 0.4,
  FUEL_COST: 0.2,
} as const;

export interface RouteCostInput {
  distance: number;
  travelTime: number;
  fuelCost: number;
  trafficMultiplier?: number;
}

export function calculateEffectiveTravelTime(travelTime: number, trafficMultiplier = 1): number {
  return round2(travelTime * Math.max(0.1, trafficMultiplier));
}

export function calculateEffectiveCost(input: RouteCostInput, applyTraffic = true): number {
  const multiplier = applyTraffic ? Math.max(0.1, input.trafficMultiplier ?? 1) : 1;
  const adjustedTime = input.travelTime * multiplier;
  const cost =
    input.distance * COST_WEIGHTS.DISTANCE +
    adjustedTime * COST_WEIGHTS.TRAVEL_TIME +
    input.fuelCost * COST_WEIGHTS.FUEL_COST;
  return round2(cost);
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export interface GraphHub {
  id: string;
  code: string;
  name: string;
  city: string;
}

export interface GraphRoute {
  id: string;
  sourceHubId: string;
  destinationHubId: string;
  distance: number;
  travelTime: number;
  fuelCost: number;
  trafficMultiplier: number;
  isBlocked: boolean;
  isActive?: boolean;
}

export interface WeightedEdge {
  routeId: string;
  from: string;
  to: string;
  distance: number;
  travelTime: number;
  effectiveTravelTime: number;
  fuelCost: number;
  trafficMultiplier: number;
  baseCost: number;
  effectiveCost: number;
}

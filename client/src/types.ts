export type UserRole = 'ADMIN' | 'DISPATCHER' | 'VIEWER';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive?: boolean;
  createdAt?: string;
}

export interface Hub {
  id: string;
  code: string;
  name: string;
  city: string;
  state?: string;
  country: string;
  coordinates: {
    lat: number;
    lng: number;
  };
  capacity: number;
  isActive: boolean;
}

export interface RouteItem {
  id: string;
  sourceHub: Hub;
  destinationHub: Hub;
  distance: number;
  travelTime: number;
  fuelCost: number;
  trafficMultiplier: number;
  isBlocked: boolean;
  reason?: string;
  isActive: boolean;
  effectiveTravelTime: number;
  effectiveCost: number;
  baseCost: number;
  updatedAt: string;
}

export interface DeliveryItem {
  id: string;
  trackingCode: string;
  sourceHub: Hub;
  destinationHub: Hub;
  status: 'PENDING' | 'IN_TRANSIT' | 'REROUTED' | 'DELIVERED' | 'CANCELLED';
  priority: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
  routePath: Hub[];
  routeIds: string[];
  totalCost: number;
  totalDistance: number;
  totalTravelTime: number;
  totalFuelCost: number;
  unreachable: boolean;
  recalculationCount: number;
  lastRecalculatedAt?: string;
  notes?: string;
}

export interface OptimizeSegment {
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

export interface OptimizeResult {
  found: boolean;
  algorithm: string;
  formula: string;
  applyTraffic: boolean;
  cached: boolean;
  path: Array<{ id: string; code: string; name: string; city: string }>;
  hubIds: string[];
  routeIds: string[];
  segments: OptimizeSegment[];
  totalCost: number;
  baseCost: number;
  totalDistance: number;
  totalTravelTime: number;
  totalFuelCost: number;
  visitedNodes: number;
  executionTimeMs: number;
  stops?: Array<{ id: string; code: string; name: string; city: string }>;
  failedLeg?: { from: string; to: string };
}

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

export interface TopRoutesResult {
  k: number;
  algorithm: string;
  complexity: string;
  evaluatedRoutes: number;
  skippedBlockedRoutes: number;
  heapOperations: number;
  cached: boolean;
  routes: RankedRoute[];
}

export interface DetectedCycle {
  hubIds: string[];
  hubCodes: string[];
  routeIds: string[];
  length: number;
  label: string;
}

export interface CycleResult {
  hasCycles: boolean;
  algorithm: string;
  totalCycles: number;
  cycles: DetectedCycle[];
  affectedHubs: Array<{ id: string; code: string; name: string; city: string }>;
  affectedHubIds: string[];
  affectedHubCodes: string[];
  cached: boolean;
}

export interface SummaryData {
  totalHubs: number;
  totalRoutes: number;
  blockedRoutes: number;
  activeRoutes: number;
  avgTrafficMultiplier: number;
  deliveries: Record<string, number>;
  cycleCount: number;
  affectedHubCodes: string[];
  fastestRoute: RankedRoute | null;
}

export interface TrafficLogItem {
  id: string;
  routeId: RouteItem | null;
  previousMultiplier: number;
  newMultiplier: number;
  previousBlocked: boolean;
  newBlocked: boolean;
  reason?: string;
  updatedBy: string;
  recalculatedDeliveries: number;
  unreachableDeliveries: number;
  createdAt: string;
}

export interface LiveEventEntry {
  id: string;
  event: string;
  timestamp: string;
  summary: string;
}

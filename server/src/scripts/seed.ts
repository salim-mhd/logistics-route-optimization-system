import bcrypt from 'bcryptjs';
import { Types } from 'mongoose';
import { findShortestPath } from '../algorithms/dijkstra';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { logger } from '../config/logger';
import { DeliveryModel } from '../models/Delivery';
import { HubModel } from '../models/Hub';
import { RouteModel } from '../models/Route';
import { TrafficLogModel } from '../models/TrafficLog';
import { UserModel } from '../models/User';

const HUB_SEEDS = [
  { code: 'NYC', name: 'Newark Liberty Hub', city: 'New York', state: 'NY', coordinates: { lat: 40.7128, lng: -74.006 }, capacity: 1200 },
  { code: 'BOS', name: 'Boston Seaport Hub', city: 'Boston', state: 'MA', coordinates: { lat: 42.3601, lng: -71.0589 }, capacity: 800 },
  { code: 'PHL', name: 'Philadelphia Freight Center', city: 'Philadelphia', state: 'PA', coordinates: { lat: 39.9526, lng: -75.1652 }, capacity: 900 },
  { code: 'CHI', name: 'Chicago O’Hare Mega Hub', city: 'Chicago', state: 'IL', coordinates: { lat: 41.8781, lng: -87.6298 }, capacity: 1500 },
  { code: 'ATL', name: 'Atlanta Hartsfield Hub', city: 'Atlanta', state: 'GA', coordinates: { lat: 33.749, lng: -84.388 }, capacity: 1100 },
  { code: 'DAL', name: 'Dallas-Fort Worth Hub', city: 'Dallas', state: 'TX', coordinates: { lat: 32.7767, lng: -96.797 }, capacity: 1150 },
  { code: 'DEN', name: 'Denver Front Range Hub', city: 'Denver', state: 'CO', coordinates: { lat: 39.7392, lng: -104.9903 }, capacity: 950 },
  { code: 'LAX', name: 'Los Angeles Inland Hub', city: 'Los Angeles', state: 'CA', coordinates: { lat: 34.0522, lng: -118.2437 }, capacity: 1400 },
];

// Directed corridors (includes deliberate cycle: CHI -> ATL -> DAL -> CHI and NYC -> PHL -> NYC)
const ROUTE_SEEDS = [
  { from: 'NYC', to: 'BOS', distance: 345, travelTime: 225, fuelCost: 62, trafficMultiplier: 1.0, isBlocked: false },
  { from: 'NYC', to: 'PHL', distance: 152, travelTime: 105, fuelCost: 28, trafficMultiplier: 1.0, isBlocked: false },
  { from: 'PHL', to: 'NYC', distance: 152, travelTime: 110, fuelCost: 29, trafficMultiplier: 1.0, isBlocked: false },
  { from: 'BOS', to: 'CHI', distance: 1580, travelTime: 910, fuelCost: 285, trafficMultiplier: 1.0, isBlocked: false },
  { from: 'NYC', to: 'CHI', distance: 1270, travelTime: 740, fuelCost: 230, trafficMultiplier: 1.5, isBlocked: false, reason: 'I-80 corridor congestion' },
  { from: 'PHL', to: 'CHI', distance: 1215, travelTime: 705, fuelCost: 218, trafficMultiplier: 1.0, isBlocked: false },
  { from: 'PHL', to: 'ATL', distance: 1250, travelTime: 720, fuelCost: 225, trafficMultiplier: 1.0, isBlocked: true, reason: 'Scheduled bridge maintenance' },
  { from: 'CHI', to: 'ATL', distance: 1150, travelTime: 655, fuelCost: 205, trafficMultiplier: 1.0, isBlocked: false },
  { from: 'ATL', to: 'DAL', distance: 1260, travelTime: 710, fuelCost: 222, trafficMultiplier: 1.0, isBlocked: false },
  { from: 'DAL', to: 'CHI', distance: 1490, travelTime: 860, fuelCost: 268, trafficMultiplier: 1.1, isBlocked: false },
  { from: 'CHI', to: 'DEN', distance: 1615, travelTime: 895, fuelCost: 290, trafficMultiplier: 1.0, isBlocked: false },
  { from: 'DAL', to: 'DEN', distance: 1280, travelTime: 735, fuelCost: 228, trafficMultiplier: 1.0, isBlocked: false },
  { from: 'DAL', to: 'LAX', distance: 2310, travelTime: 1290, fuelCost: 412, trafficMultiplier: 1.15, isBlocked: false },
  { from: 'DEN', to: 'LAX', distance: 1635, travelTime: 930, fuelCost: 295, trafficMultiplier: 1.0, isBlocked: false },
  { from: 'ATL', to: 'LAX', distance: 3500, travelTime: 1960, fuelCost: 615, trafficMultiplier: 1.2, isBlocked: false },
  { from: 'NYC', to: 'ATL', distance: 1385, travelTime: 790, fuelCost: 245, trafficMultiplier: 1.05, isBlocked: false },
];

const DELIVERY_SEEDS = [
  { trackingCode: 'TRK-1001', from: 'NYC', to: 'LAX', priority: 'URGENT' as const, notes: 'Medical supplies shipment' },
  { trackingCode: 'TRK-1002', from: 'NYC', to: 'CHI', priority: 'HIGH' as const, notes: 'Priority retail restock' },
  { trackingCode: 'TRK-1003', from: 'BOS', to: 'DAL', priority: 'NORMAL' as const, notes: 'Industrial hardware pallets' },
  { trackingCode: 'TRK-1004', from: 'PHL', to: 'DEN', priority: 'HIGH' as const, notes: 'Cold-chain food freight' },
  { trackingCode: 'TRK-1005', from: 'NYC', to: 'ATL', priority: 'NORMAL' as const, notes: 'E-commerce fulfillment batch' },
  { trackingCode: 'TRK-1006', from: 'CHI', to: 'LAX', priority: 'LOW' as const, notes: 'Standard parcel consolidation' },
];

async function seed(): Promise<void> {
  await connectDatabase();
  logger.info('Seeding Logistics Route Optimization database...');

  // Reset collections for idempotent seed
  await Promise.all([
    TrafficLogModel.deleteMany({}),
    DeliveryModel.deleteMany({}),
    RouteModel.deleteMany({}),
    HubModel.deleteMany({}),
    UserModel.deleteMany({}),
  ]);

  // Seed RBAC demo users
  const [adminHash, dispatcherHash, viewerHash] = await Promise.all([
    bcrypt.hash('Admin@123', 10),
    bcrypt.hash('Dispatch@123', 10),
    bcrypt.hash('Viewer@123', 10),
  ]);

  await UserModel.insertMany([
    { name: 'Alex Morgan (Admin)', email: 'admin@logistics.io', passwordHash: adminHash, role: 'ADMIN' },
    { name: 'Jordan Lee (Dispatcher)', email: 'dispatcher@logistics.io', passwordHash: dispatcherHash, role: 'DISPATCHER' },
    { name: 'Sam Taylor (Viewer)', email: 'viewer@logistics.io', passwordHash: viewerHash, role: 'VIEWER' },
  ]);

  // Seed hubs
  const hubs = await HubModel.insertMany(HUB_SEEDS);
  const hubByCode = new Map(hubs.map((h) => [h.code, h]));

  // Seed routes
  const routeDocs = await RouteModel.insertMany(
    ROUTE_SEEDS.map((r) => ({
      sourceHub: hubByCode.get(r.from)!._id,
      destinationHub: hubByCode.get(r.to)!._id,
      distance: r.distance,
      travelTime: r.travelTime,
      fuelCost: r.fuelCost,
      trafficMultiplier: r.trafficMultiplier,
      isBlocked: r.isBlocked,
      reason: r.reason ?? '',
      lastUpdatedBy: 'seed',
    }))
  );

  // Build graph snapshot for initial optimal paths
  const graphHubs = hubs.map((h) => ({ id: String(h._id), code: h.code, name: h.name, city: h.city }));
  const graphRoutes = routeDocs.map((r) => ({
    id: String(r._id),
    sourceHubId: String(r.sourceHub),
    destinationHubId: String(r.destinationHub),
    distance: r.distance,
    travelTime: r.travelTime,
    fuelCost: r.fuelCost,
    trafficMultiplier: r.trafficMultiplier,
    isBlocked: r.isBlocked,
    isActive: r.isActive,
  }));

  // Seed deliveries with computed optimal paths
  const deliveries = DELIVERY_SEEDS.map((d) => {
    const src = hubByCode.get(d.from)!;
    const dst = hubByCode.get(d.to)!;
    const optimal = findShortestPath(graphHubs, graphRoutes, String(src._id), String(dst._id), {
      applyTraffic: true,
    });
    return {
      trackingCode: d.trackingCode,
      sourceHub: src._id,
      destinationHub: dst._id,
      status: 'PENDING',
      priority: d.priority,
      routePath: optimal.hubIds.map((id) => new Types.ObjectId(id)),
      routeIds: optimal.routeIds.map((id) => new Types.ObjectId(id)),
      totalCost: optimal.totalCost,
      totalDistance: optimal.totalDistance,
      totalTravelTime: optimal.totalTravelTime,
      totalFuelCost: optimal.totalFuelCost,
      unreachable: !optimal.found,
      notes: d.notes,
      lastRecalculatedAt: new Date(),
    };
  });

  await DeliveryModel.insertMany(deliveries);

  logger.info('Seed completed successfully', {
    users: 3,
    hubs: hubs.length,
    routes: routeDocs.length,
    deliveries: deliveries.length,
  });

  await disconnectDatabase();
}

seed().catch((err) => {
  logger.error('Seed failed', { error: err instanceof Error ? err.message : String(err) });
  process.exit(1);
});

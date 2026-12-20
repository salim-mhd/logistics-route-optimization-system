import { GraphHub, GraphRoute } from '../algorithms/types';
import { hubRepository } from '../repositories/hubRepository';
import { routeRepository } from '../repositories/routeRepository';

export async function loadGraphSnapshot(): Promise<{ hubs: GraphHub[]; routes: GraphRoute[] }> {
  const [hubDocs, routeDocs] = await Promise.all([
    hubRepository.findAllActive(),
    routeRepository.findAllForGraph(),
  ]);

  const hubs: GraphHub[] = hubDocs.map((h) => ({
    id: String(h._id),
    code: h.code,
    name: h.name,
    city: h.city,
  }));

  const routes: GraphRoute[] = routeDocs.map((r) => ({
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

  return { hubs, routes };
}

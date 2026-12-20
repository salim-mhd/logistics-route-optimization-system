import { Types } from 'mongoose';
import { cacheService } from '../config/cache';
import { SOCKET_EVENTS } from '../config/socket';
import { hubRepository } from '../repositories/hubRepository';
import { RouteListFilter, routeRepository } from '../repositories/routeRepository';
import { AppError } from '../utils/AppError';
import { eventBus } from '../utils/eventBus';
import { buildPaginationMeta, parsePagination } from '../utils/pagination';

export interface CreateRouteInput {
  sourceHub: string;
  destinationHub: string;
  distance: number;
  travelTime: number;
  fuelCost: number;
  trafficMultiplier?: number;
  isBlocked?: boolean;
  reason?: string;
}

export interface UpdateRouteInput {
  sourceHub?: string;
  destinationHub?: string;
  distance?: number;
  travelTime?: number;
  fuelCost?: number;
  trafficMultiplier?: number;
  isBlocked?: boolean;
  reason?: string;
  isActive?: boolean;
}

export class RouteService {
  async createRoute(input: CreateRouteInput, actor = 'system') {
    const [source, destination] = await Promise.all([
      hubRepository.findByIdOrCode(input.sourceHub),
      hubRepository.findByIdOrCode(input.destinationHub),
    ]);

    if (!source) {
      throw AppError.notFound(`Source hub '${input.sourceHub}' not found`, 'HUB_NOT_FOUND');
    }
    if (!destination) {
      throw AppError.notFound(`Destination hub '${input.destinationHub}' not found`, 'HUB_NOT_FOUND');
    }
    if (String(source._id) === String(destination._id)) {
      throw AppError.badRequest('Source hub and destination hub cannot be the same', undefined, 'SELF_LOOP_NOT_ALLOWED');
    }

    const existing = await routeRepository.findByPair(String(source._id), String(destination._id));
    if (existing) {
      throw AppError.conflict(
        `A route from ${source.code} to ${destination.code} already exists`,
        'ROUTE_EXISTS'
      );
    }

    const route = await routeRepository.create({
      sourceHub: source._id as Types.ObjectId,
      destinationHub: destination._id as Types.ObjectId,
      distance: input.distance,
      travelTime: input.travelTime,
      fuelCost: input.fuelCost,
      trafficMultiplier: input.trafficMultiplier ?? 1.0,
      isBlocked: input.isBlocked ?? false,
      reason: input.reason ?? '',
      lastUpdatedBy: actor,
    });

    await cacheService.invalidateAllRoutingCaches();

    const json = route.toJSON();
    eventBus.publish(SOCKET_EVENTS.ROUTE_CREATED, {
      routeId: String(route._id),
      sourceHubId: String(source._id),
      destinationHubId: String(destination._id),
      route: json,
      actor,
    });

    return json;
  }

  async listRoutes(filter: RouteListFilter, pageRaw?: unknown, limitRaw?: unknown) {
    const pagination = parsePagination(pageRaw, limitRaw, 20, 200);

    // Resolve hub codes if provided instead of ObjectIds
    const resolvedFilter: RouteListFilter = { ...filter };
    if (filter.sourceHub && !Types.ObjectId.isValid(filter.sourceHub)) {
      const hub = await hubRepository.findByCode(filter.sourceHub);
      if (!hub) return { items: [], meta: buildPaginationMeta(0, pagination.page, pagination.limit) };
      resolvedFilter.sourceHub = String(hub._id);
    }
    if (filter.destinationHub && !Types.ObjectId.isValid(filter.destinationHub)) {
      const hub = await hubRepository.findByCode(filter.destinationHub);
      if (!hub) return { items: [], meta: buildPaginationMeta(0, pagination.page, pagination.limit) };
      resolvedFilter.destinationHub = String(hub._id);
    }

    const { items, total } = await routeRepository.findPaginated(resolvedFilter, pagination);
    return {
      items: items.map((r) => r.toJSON()),
      meta: buildPaginationMeta(total, pagination.page, pagination.limit),
    };
  }

  async getAllRoutesForGraph() {
    const routes = await routeRepository.findAllActiveWithHubs();
    return routes.map((r) => r.toJSON());
  }

  async getRouteById(id: string) {
    const route = await routeRepository.findById(id);
    if (!route) {
      throw AppError.notFound('Route not found', 'ROUTE_NOT_FOUND');
    }
    return route.toJSON();
  }

  async updateRoute(id: string, input: UpdateRouteInput, actor = 'system') {
    const existingRoute = await routeRepository.findById(id);
    if (!existingRoute) {
      throw AppError.notFound('Route not found', 'ROUTE_NOT_FOUND');
    }

    const { sourceHub: srcInput, destinationHub: dstInput, ...rest } = input;
    const patch: Record<string, unknown> = {
      ...rest,
      lastUpdatedBy: actor,
    };

    if (srcInput !== undefined || dstInput !== undefined) {
      const currentSrcId = String(
        (existingRoute.sourceHub as { _id?: Types.ObjectId })._id ?? existingRoute.sourceHub
      );
      const currentDstId = String(
        (existingRoute.destinationHub as { _id?: Types.ObjectId })._id ??
          existingRoute.destinationHub
      );

      const [source, destination] = await Promise.all([
        srcInput ? hubRepository.findByIdOrCode(srcInput) : hubRepository.findById(currentSrcId),
        dstInput ? hubRepository.findByIdOrCode(dstInput) : hubRepository.findById(currentDstId),
      ]);

      if (!source) {
        throw AppError.notFound(`Source hub '${srcInput}' not found`, 'HUB_NOT_FOUND');
      }
      if (!destination) {
        throw AppError.notFound(`Destination hub '${dstInput}' not found`, 'HUB_NOT_FOUND');
      }
      if (String(source._id) === String(destination._id)) {
        throw AppError.badRequest(
          'Source hub and destination hub cannot be the same',
          undefined,
          'SELF_LOOP_NOT_ALLOWED'
        );
      }

      const duplicate = await routeRepository.findByPair(
        String(source._id),
        String(destination._id)
      );
      if (duplicate && String(duplicate._id) !== id) {
        throw AppError.conflict(
          `A route from ${source.code} to ${destination.code} already exists`,
          'ROUTE_EXISTS'
        );
      }

      patch.sourceHub = source._id;
      patch.destinationHub = destination._id;
    }

    const updated = await routeRepository.updateById(id, patch);
    if (!updated) {
      throw AppError.notFound('Route not found', 'ROUTE_NOT_FOUND');
    }

    await cacheService.invalidateAllRoutingCaches();

    const json = updated.toJSON();
    eventBus.publish(SOCKET_EVENTS.ROUTE_UPDATED, {
      routeId: String(updated._id),
      route: json,
      actor,
    });

    return json;
  }

  async deleteRoute(id: string, actor = 'system') {
    const deleted = await routeRepository.deleteById(id);
    if (!deleted) {
      throw AppError.notFound('Route not found', 'ROUTE_NOT_FOUND');
    }

    await cacheService.invalidateAllRoutingCaches();
    eventBus.publish(SOCKET_EVENTS.ROUTE_DELETED, {
      routeId: String(deleted._id),
      actor,
    });

    return deleted.toJSON();
  }
}

export const routeService = new RouteService();
